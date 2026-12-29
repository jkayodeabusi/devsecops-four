# Full config: Jenkins

On Jenkins you run the platform, so the config covers four things: the pipeline, the agent pod, the controller (JCasC and plugins) and the security team's shared library. This is the classic lane.

```text
app-repo/
├── Jenkinsfile                          # Jenkinsfile.classic in the package
├── jenkins/pod-templates/devsecops.yaml
├── app-classic/                         # pom.xml, src/, Dockerfile
└── deploy/

security/jenkins-devsecops-lib/          # shared library repo, tag v1.4.0
└── vars/dsoSecrets.groovy  dsoScan.groovy  dsoSign.groovy  dsoCloud.groovy  dsoRegistryLogin.groovy

jenkins-controller/                      # platform team
├── casc/jenkins.yaml
└── plugins.txt
```

## Jenkinsfile

```groovy
// DSO-01: security steps come from the shared library, pinned to a release tag.
// JCasC sets allowVersionOverride: false, so a Jenkinsfile cannot swap the version.
@Library('devsecops-lib@v1.4.0') _

pipeline {
    agent none                       // pods per stage; the approval wait holds no pod

    options {
        disableConcurrentBuilds(abortPrevious: true)   // newer build aborts the older one
        buildDiscarder(logRotator(numToKeepStr: '50', artifactNumToKeepStr: '20'))
        timestamps()
    }

    environment {
        APP_DIR    = 'app-classic'
        IMAGE      = '123456789012.dkr.ecr.ca-central-1.amazonaws.com/devsecops/classic'
        SIGN_KEY   = 'awskms:///alias/devsecops-signing'
        AWS_ROLE   = 'arn:aws:iam::123456789012:role/jenkins-devsecops'
        AWS_REGION = 'ca-central-1'
    }

    stages {
        stage('CI') {
            agent { kubernetes { yamlFile 'jenkins/pod-templates/devsecops.yaml' } }
            options { timeout(time: 45, unit: 'MINUTES') }
            environment { DOCKER_CONFIG = "${env.WORKSPACE}/.docker" }   // shared by all containers
            stages {
                // STAGE 2 - SOURCE (DSO-02..05): four scanners in parallel
                stage('Source') {
                    parallel {
                        stage('DSO-02 gitleaks') { steps { container('gitleaks') { dsoSecrets() } } }
                        stage('DSO-03 Semgrep')  { steps { container('semgrep')  { script { dsoScan.sast() } } } }
                        stage('DSO-04 Trivy fs') { steps { container('trivy')    { script { dsoScan.sca(env.APP_DIR) } } } }
                        stage('DSO-05 Checkov')  { steps { container('checkov')  { script { dsoScan.iac() } } } }
                    }
                    post {
                        always {
                            // JENKINS-ONLY: Warnings NG renders every SARIF file as one report
                            recordIssues(enabledForFailure: true,
                                         tools: [sarif(pattern: 'reports/*.sarif', id: 'security', name: 'Security findings')])
                        }
                    }
                }

                // STAGE 3 - TEST (DSO-06)
                stage('Test') {
                    steps { container('maven') { sh 'mvn -B -f "$APP_DIR/pom.xml" verify' } }
                    post {
                        always { junit testResults: 'app-classic/target/surefire-reports/TEST-*.xml', allowEmptyResults: false }
                    }
                }

                // STAGE 4 - PACKAGE (DSO-07..10), main branch only
                stage('Package') {
                    when { branch 'main' }
                    steps {
                        container('cloud') { dsoRegistryLogin(env.AWS_ROLE, env.AWS_REGION, env.IMAGE.tokenize('/')[0]) }
                        container('buildkit') {
                            // DSO-07 rootless BuildKit; metadata.json holds the pushed digest
                            sh '''
                                buildctl-daemonless.sh build --frontend dockerfile.v0 \
                                  --local context="$APP_DIR" --local dockerfile="$APP_DIR" \
                                  --output type=image,name="$IMAGE:$BUILD_NUMBER",push=true \
                                  --metadata-file metadata.json
                            '''
                        }
                        script {
                            def digest = readJSON(file: 'metadata.json')['containerimage.digest']
                            env.IMAGE_REF = "${env.IMAGE}@${digest}"
                        }
                        container('trivy') { script { dsoScan.image(env.IMAGE_REF) } }   // DSO-08, DSO-09
                        container('cosign') {
                            // DSO-10 JENKINS-ONLY: KMS key, not keyless
                            dsoCloud('aws', [roleArn: env.AWS_ROLE]) {
                                script { dsoSign.sign(env.IMAGE_REF, env.SIGN_KEY, [cyclonedx: 'sbom.cdx.json']) }
                            }
                        }
                        archiveArtifacts artifacts: 'sbom.cdx.json', fingerprint: true
                        writeFile file: 'image-ref.txt', text: env.IMAGE_REF
                        stash name: 'release', includes: 'image-ref.txt'
                    }
                }
            }
        }

        // STAGE 5 - RELEASE GATE (DSO-12). No agent: waiting costs nothing.
        // Folder RBAC is what stops a developer approving their own change.
        stage('Release gate') {
            when { branch 'main' }
            options { timeout(time: 4, unit: 'HOURS') }      // unanswered = aborted
            input {
                message 'Deploy the signed image to production?'
                ok 'Deploy'
                submitter 'release-approvers'
            }
            steps { milestone(ordinal: 10, label: 'approved') }   // older builds cannot pass later
        }

        // STAGES 5-6 - VERIFY + DEPLOY (DSO-11, DSO-13)
        stage('Deploy') {
            when { branch 'main' }
            agent { kubernetes { yamlFile 'jenkins/pod-templates/devsecops.yaml' } }
            options {
                lock(resource: 'production')                 // one deployment at a time
                timeout(time: 30, unit: 'MINUTES')
            }
            environment { DOCKER_CONFIG = "${env.WORKSPACE}/.docker" }
            steps {
                unstash 'release'
                script { env.IMAGE_REF = readFile('image-ref.txt').trim() }
                container('cloud') { dsoRegistryLogin(env.AWS_ROLE, env.AWS_REGION, env.IMAGE.tokenize('/')[0]) }
                container('cosign') {
                    dsoCloud('aws', [roleArn: env.AWS_ROLE]) {
                        script { dsoSign.verify(env.IMAGE_REF, env.SIGN_KEY, ['cyclonedx']) }   // DSO-11
                    }
                }
                container('cloud') {
                    // DSO-13: pick the cloud (see Cloud login)
                    dsoCloud('aws', [roleArn: env.AWS_ROLE]) {
                        sh '''
                            aws eks update-kubeconfig --name prod --region "$AWS_REGION"
                            kubectl -n app set image deployment/classic app="$IMAGE_REF"
                            kubectl -n app rollout status deployment/classic --timeout=5m
                        '''
                    }
                }
            }
        }

        // STAGE 7 - VERIFY: DAST against staging (DSO-14)
        stage('DAST') {
            when { branch 'main' }
            agent { kubernetes { yamlFile 'jenkins/pod-templates/devsecops.yaml' } }
            steps {
                container('zap') {
                    sh 'mkdir -p zap && zap-baseline.py -t "$STAGING_URL" -r zap/zap-report.html -J zap/zap-report.json'
                }
            }
            post { always { archiveArtifacts artifacts: 'zap/**', allowEmptyArchive: true } }
        }
    }
}
```

## jenkins/pod-templates/devsecops.yaml

```yaml
# Every scanner is its own pinned container in one throwaway pod.
# DSO-01: add @sha256 digests to every image.
apiVersion: v1
kind: Pod
metadata:
  labels:
    purpose: devsecops-ci
spec:
  automountServiceAccountToken: false     # the build never talks to this cluster's API
  securityContext:
    runAsNonRoot: true
    runAsUser: 1000
    fsGroup: 1000
    seccompProfile:
      type: RuntimeDefault
  containers:
    - name: gitleaks
      image: ghcr.io/gitleaks/gitleaks:v8.30.1
      command: ["sleep"]                   # override ENTRYPOINT so Jenkins can exec steps
      args: ["infinity"]
    - name: semgrep
      image: semgrep/semgrep:1.185.0
      command: ["sleep"]
      args: ["infinity"]
    - name: trivy
      image: aquasec/trivy:0.76.2
      command: ["sleep"]
      args: ["infinity"]
    - name: checkov
      image: bridgecrew/checkov:3.4.5
      command: ["sleep"]
      args: ["infinity"]
    - name: maven
      image: maven:3.9.9-eclipse-temurin-21
      command: ["sleep"]
      args: ["infinity"]
    - name: buildkit                       # rootless image builds, no Docker socket
      image: moby/buildkit:v0.35.0-rootless
      command: ["sleep"]
      args: ["infinity"]
      env:
        - name: BUILDKITD_FLAGS
          value: --oci-worker-no-process-sandbox
      securityContext:
        runAsUser: 1000
        seccompProfile:
          type: Unconfined                 # required by rootless BuildKit
        appArmorProfile:
          type: Unconfined
    - name: cosign
      image: ghcr.io/sigstore/cosign/cosign:v3.1.4
      command: ["sleep"]
      args: ["infinity"]
    - name: cloud                          # aws / az / gcloud / oci CLIs + kubectl
      image: registry.example.com/platform/cloud-cli:2026.11
      command: ["sleep"]
      args: ["infinity"]
    - name: zap
      image: ghcr.io/zaproxy/zaproxy:stable
      command: ["sleep"]
      args: ["infinity"]
```

## Shared library: vars/dsoSecrets.groovy

```groovy
// DSO-02 gitleaks. Teams call dsoSecrets(); they cannot weaken the flags.
def call(Map args = [:]) {
    String range = env.CHANGE_TARGET ? "origin/${env.CHANGE_TARGET}..HEAD" : 'HEAD~1..HEAD'
    sh """
        set -eu
        mkdir -p reports
        git config --global --add safe.directory "\$PWD"
        ${env.CHANGE_TARGET ? "git fetch --no-tags origin ${env.CHANGE_TARGET}:refs/remotes/origin/${env.CHANGE_TARGET}" : ''}
        gitleaks git --log-opts='${range}' --redact --exit-code 1 \\
          --report-format sarif --report-path reports/gitleaks.sarif .
    """
}
```

## Shared library: vars/dsoScan.groovy

```groovy
// The tool's exit code is the gate; the SARIF is the evidence.
def sast() {                                    // DSO-03
    sh '''
        mkdir -p reports
        semgrep scan --config p/default --config p/owasp-top-ten \
          --severity ERROR --error --sarif --output reports/semgrep.sarif
    '''
}

def sca(String dir) {                           // DSO-04
    sh """
        mkdir -p reports
        trivy fs --scanners vuln --severity HIGH,CRITICAL --ignore-unfixed --exit-code 1 \\
          --format sarif --output reports/trivy-fs.sarif '${dir}'
    """
}

def iac() {                                     // DSO-05
    sh '''
        mkdir -p reports
        checkov -d . --framework dockerfile kubernetes terraform \
          -o cli -o sarif --output-file-path console,reports
    '''
}

def image(String ref) {                         // DSO-08 + DSO-09
    sh """
        trivy image --severity HIGH,CRITICAL --ignore-unfixed --exit-code 1 '${ref}'
        trivy image --format cyclonedx --output sbom.cdx.json '${ref}'
    """
}
```

## Shared library: vars/dsoSign.groovy

```groovy
// Public Sigstore does not trust a self-hosted Jenkins issuer, so sign with a KMS key.
// awskms:///alias/...   azurekms://<vault>.vault.azure.net/<key>
// gcpkms://projects/<p>/locations/<l>/keyRings/<r>/cryptoKeys/<k>   hashivault://<key>
def sign(String ref, String kmsKey, Map attest = [:]) {
    sh "cosign sign --yes --key '${kmsKey}' '${ref}'"
    attest.each { type, file ->
        sh "cosign attest --yes --key '${kmsKey}' --type '${type}' --predicate '${file}' '${ref}'"
    }
}

def verify(String ref, String kmsKey, List attestTypes = []) {
    sh "cosign verify --key '${kmsKey}' '${ref}' > /dev/null"
    attestTypes.each { type ->
        sh "cosign verify-attestation --key '${kmsKey}' --type '${type}' '${ref}' > /dev/null"
    }
}
```

## Shared library: vars/dsoCloud.groovy

```groovy
// DSO-13 short-lived cloud credentials from a Jenkins-issued OIDC token
// (OpenID Connect Provider plugin, issuer https://<jenkins-url>/oidc).
// Credentials of kind "OpenID Connect id token as file":
//   oidc-aws (aud sts.amazonaws.com)  oidc-azure (aud api://AzureADTokenExchange)
//   oidc-gcp (aud = WIF provider)     oidc-oci (aud = OCI identity domain)
def call(String cloud, Map cfg = [:], Closure body) {
    switch (cloud) {
        case 'aws':
            withCredentials([file(credentialsId: 'oidc-aws', variable: 'AWS_WEB_IDENTITY_TOKEN_FILE')]) {
                withEnv(["AWS_ROLE_ARN=${cfg.roleArn}", "AWS_ROLE_SESSION_NAME=jenkins-${env.BUILD_TAG}"]) {
                    body()
                }
            }
            break
        case 'azure':
            withCredentials([file(credentialsId: 'oidc-azure', variable: 'AZ_TOKEN_FILE')]) {
                sh """
                    az login --service-principal -u '${cfg.clientId}' -t '${cfg.tenantId}' \\
                      --federated-token "\$(cat "\$AZ_TOKEN_FILE")" --output none
                """
                body()
            }
            break
        case 'gcp':
            withCredentials([file(credentialsId: 'oidc-gcp', variable: 'ID_TOKEN_FILE')]) {
                writeFile file: "${env.WORKSPACE_TMP}/gcp-creds.json", text: """{
  "type": "external_account",
  "audience": "${cfg.audience}",
  "subject_token_type": "urn:ietf:params:oauth:token-type:jwt",
  "token_url": "https://sts.googleapis.com/v1/token",
  "service_account_impersonation_url": "https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/${cfg.serviceAccount}:generateAccessToken",
  "credential_source": { "file": "${ID_TOKEN_FILE}", "format": { "type": "text" } }
}"""
                withEnv(["GOOGLE_APPLICATION_CREDENTIALS=${env.WORKSPACE_TMP}/gcp-creds.json"]) {
                    sh 'gcloud auth login --brief --cred-file="$GOOGLE_APPLICATION_CREDENTIALS"'
                    body()
                }
            }
            break
        case 'oci':
            // OCI IAM token exchange: trade the Jenkins JWT for an OCI session token
            withCredentials([file(credentialsId: 'oidc-oci', variable: 'OCI_JWT_FILE')]) {
                body()
            }
            break
        default:
            error "dsoCloud: unknown cloud '${cloud}'"
    }
}
```

## Shared library: vars/dsoRegistryLogin.groovy

```groovy
// Short-lived registry login written to $DOCKER_CONFIG, shared by every container
// in the pod. Example for ECR; for ACR, GAR or OCIR swap the token command.
def call(String roleArn, String region, String registry) {
    dsoCloud('aws', [roleArn: roleArn]) {
        sh """
            set -eu
            mkdir -p "\$DOCKER_CONFIG"
            pw=\$(aws ecr get-login-password --region '${region}')
            printf '{"auths":{"%s":{"auth":"%s"}}}' '${registry}' \\
              "\$(printf 'AWS:%s' "\$pw" | base64 -w0)" > "\$DOCKER_CONFIG/config.json"
        """
    }
}
```

## Controller: casc/jenkins.yaml

```yaml
jenkins:
  systemMessage: "DevSecOps controller - configured as code; manual changes are overwritten."
  numExecutors: 0                 # never run builds on the controller
  disableRememberMe: true
  markupFormatter: plainText
  crumbIssuer: standard           # CSRF protection
  remotingSecurity:
    enabled: true                 # agents cannot command the controller
  # Plug in your IdP (OIDC/SAML) with folder-scoped roles.

unclassified:
  location:
    url: https://jenkins.example.com/   # also the OIDC issuer base: https://jenkins.example.com/oidc
  globalLibraries:
    libraries:
      - name: devsecops-lib
        defaultVersion: v1.4.0
        allowVersionOverride: false     # Jenkinsfiles cannot request another branch or tag
        implicit: false
        includeInChangesets: false
        retriever:
          modernSCM:
            scm:
              git:
                remote: https://git.example.com/security/jenkins-devsecops-lib.git

security:
  gitHostKeyVerificationConfiguration:
    sshHostKeyVerificationStrategy: knownHostsFileVerificationStrategy
```

## Controller: plugins.txt

```text
# Install with: jenkins-plugin-cli --plugin-file plugins.txt
# then freeze tested versions as id:version lines.
# Keep oidc-provider newer than 96.vee8ed882ec4d (CVE-2025-47884).
configuration-as-code
workflow-aggregator
pipeline-model-definition
pipeline-utility-steps
kubernetes
git
credentials-binding
oidc-provider
warnings-ng
junit
lockable-resources
pipeline-milestone-step
matrix-auth
audit-trail
prometheus
timestamper
```
