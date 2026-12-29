# Full config: Azure DevOps

There are two repositories. The app repo holds a short pipeline that only *extends* the template. The security team's templates repo owns every security stage. This is the classic lane; the full template in the package also has the AI jobs, switched on with `aiLane: true`.

```text
App/app-repo/
├── azure-pipelines-classic.yml
├── azure-devops/notation/
│   ├── trustpolicy.json
│   └── truststore/x509/ca/devsecops/   # the signing CA certificate (.crt)
├── app-classic/                        # pom.xml, src/, Dockerfile
└── deploy/

Security/pipeline-templates/            # separate repo, tag v1.0.0
└── templates/secure-pipeline.yml
```

## azure-pipelines-classic.yml (app repo)

```yaml
# This file has NO stages of its own. The production environment's
# "Required template" check rejects the run if it stops extending the template.
# PR builds: add this pipeline as a Build validation branch policy on main.

trigger:
  branches:
    include: [main]
  paths:
    include: [app-classic/*, deploy/*, azure-devops/*]

resources:
  repositories:
    - repository: templates
      type: git
      name: Security/pipeline-templates     # owned by the security team
      ref: refs/tags/v1.0.0                 # DSO-01: pinned to a reviewed release

extends:
  template: templates/secure-pipeline.yml@templates
  parameters:
    appName: classic
    appDir: app-classic
    codeqlLanguages: java
    deployEnvironment: production
    buildSteps:
      # Only tasks are accepted here; an inline script fails template expansion.
      - task: Maven@4
        displayName: DSO-06 mvn verify (unit + integration tests)
        inputs:
          mavenPomFile: app-classic/pom.xml
          goals: verify
          options: -B
          publishJUnitResults: false        # the template publishes results itself
```

## templates/secure-pipeline.yml (templates repo, classic lane)

```yaml
parameters:
  - name: appName
    type: string
  - name: appDir
    type: string
  - name: codeqlLanguages
    type: string
    default: java
  - name: buildSteps              # the ONLY steps an app may contribute
    type: stepList
    default: []
  - name: deployEnvironment       # an Environment with approvals and checks
    type: string
    default: production

variables:
  # DSO-01: scanner images pinned in the template, so a run cannot swap them.
  # Add @sha256 digests before production use.
  - name: GITLEAKS_IMAGE
    value: ghcr.io/gitleaks/gitleaks:v8.30.1
  - name: SEMGREP_IMAGE
    value: semgrep/semgrep:1.185.0
  - name: TRIVY_IMAGE
    value: aquasec/trivy:0.76.2
  - name: CHECKOV_IMAGE
    value: bridgecrew/checkov:3.4.5
  - name: ZAP_IMAGE
    value: ghcr.io/zaproxy/zaproxy:stable
  - name: NOTATION_VERSION
    value: 1.3.2
  - name: AKV_PLUGIN_VERSION
    value: 1.2.1
  - name: ORAS_VERSION
    value: 1.3.6
  - name: ACR
    value: contosodevsecops.azurecr.io     # your registry
  - name: IMAGE
    value: $(ACR)/${{ parameters.appName }}
  - name: SARIF_DIR
    value: $(Build.ArtifactStagingDirectory)/sarif

stages:
  # STAGE 2 - SOURCE (DSO-02..05)
  - stage: Source
    jobs:
      - job: scanners
        displayName: DSO-02..05 secrets, SAST, SCA, IaC
        pool:
          vmImage: ubuntu-24.04
        steps:
          - checkout: self
            fetchDepth: 0
            persistCredentials: false

          - script: |
              set -euo pipefail
              mkdir -p "$(SARIF_DIR)"
              if [ -n "${SYSTEM_PULLREQUEST_TARGETBRANCH:-}" ]; then
                git fetch --no-tags origin "${SYSTEM_PULLREQUEST_TARGETBRANCH#refs/heads/}"
                RANGE="FETCH_HEAD..HEAD"
              else
                RANGE="HEAD~1..HEAD"
              fi
              docker run --rm -v "$PWD:/repo" -v "$(SARIF_DIR):/out" -w /repo "$(GITLEAKS_IMAGE)" \
                git --log-opts="$RANGE" --redact --exit-code 1 \
                --report-format sarif --report-path /out/gitleaks.sarif /repo
            displayName: DSO-02 gitleaks (only this change's commits, redacted)

          - script: |
              docker run --rm -v "$PWD:/src" -v "$(SARIF_DIR):/out" -w /src "$(SEMGREP_IMAGE)" \
                semgrep scan --config p/default --config p/owasp-top-ten \
                --severity ERROR --error --sarif --output /out/semgrep.sarif
            displayName: DSO-03 Semgrep

          - script: |
              docker run --rm -v "$PWD:/src" -v "$(SARIF_DIR):/out" "$(TRIVY_IMAGE)" \
                fs --scanners vuln --severity HIGH,CRITICAL --ignore-unfixed --exit-code 1 \
                --format sarif --output /out/trivy-fs.sarif /src/${{ parameters.appDir }}
            displayName: DSO-04 Trivy fs

          - script: |
              docker run --rm -v "$PWD:/src" -v "$(SARIF_DIR):/out" -w /src "$(CHECKOV_IMAGE)" \
                -d /src --framework dockerfile kubernetes terraform \
                -o cli -o sarif --output-file-path console,/out
            displayName: DSO-05 Checkov IaC

          # AZURE-DEVOPS-ONLY: GitHub Advanced Security for Azure DevOps
          - task: AdvancedSecurity-Dependency-Scanning@1
            displayName: DSO-04 Advanced Security dependency scanning

          - task: AdvancedSecurity-Publish@1
            displayName: Publish all SARIF to Advanced Security
            condition: always()
            inputs:
              SarifsInputDirectory: $(SARIF_DIR)

          # Defender for Cloud (DevOps security) reads SARIF from this artifact name
          - publish: $(SARIF_DIR)
            artifact: CodeAnalysisLogs
            condition: always()

  # STAGE 3 - TEST (DSO-06)
  - stage: Test
    dependsOn: Source
    jobs:
      - job: build_test
        displayName: DSO-06 build, tests, CodeQL
        pool:
          vmImage: ubuntu-24.04
        steps:
          - checkout: self
            persistCredentials: false
          - task: AdvancedSecurity-Codeql-Init@1
            inputs:
              languages: ${{ parameters.codeqlLanguages }}
              querysuite: security-extended
          # AZURE-DEVOPS-ONLY: app build steps are filtered at compile time.
          # Inline scripts are refused, so an app cannot smuggle in `curl | sh`.
          - ${{ each step in parameters.buildSteps }}:
              - ${{ each pair in step }}:
                  ${{ if or(eq(pair.key, 'script'), eq(pair.key, 'bash'), eq(pair.key, 'pwsh'), eq(pair.key, 'powershell'), eq(pair.value, 'CmdLine@2'), eq(pair.value, 'Bash@3'), eq(pair.value, 'PowerShell@2')) }}:
                    'Inline scripts are not allowed in buildSteps': error
                  ${{ else }}:
                    ${{ pair.key }}: ${{ pair.value }}
          - task: AdvancedSecurity-Codeql-Analyze@1
          - task: PublishTestResults@2
            displayName: Test results to the Tests tab
            condition: always()
            inputs:
              testResultsFormat: JUnit
              testResultsFiles: '**/TEST-*.xml'
              failTaskOnFailedTests: true

  # STAGE 4 - PACKAGE (DSO-07..10), main branch only
  - stage: Package
    dependsOn: Test
    condition: and(succeeded(), eq(variables['Build.SourceBranch'], 'refs/heads/main'))
    jobs:
      - job: package
        displayName: DSO-07..10 build, scan, SBOM, sign
        pool:
          vmImage: ubuntu-24.04
        steps:
          - checkout: self
            persistCredentials: false

          - task: Docker@2
            displayName: Log in to ACR (workload identity service connection)
            inputs:
              command: login
              containerRegistry: acr-wif

          - task: Docker@2
            displayName: DSO-07 Build and push
            inputs:
              command: buildAndPush
              containerRegistry: acr-wif
              repository: ${{ parameters.appName }}
              Dockerfile: ${{ parameters.appDir }}/Dockerfile
              buildContext: ${{ parameters.appDir }}
              tags: $(Build.BuildId)

          - script: |
              ref=$(docker inspect --format='{{index .RepoDigests 0}}' "$(IMAGE):$(Build.BuildId)")
              echo "##vso[task.setvariable variable=IMAGE_REF;isOutput=true]$ref"
              echo "##vso[task.setvariable variable=IMAGE_REF]$ref"
            name: digest
            displayName: DSO-07 Capture the immutable digest

          - script: |
              docker run --rm -v /var/run/docker.sock:/var/run/docker.sock "$(TRIVY_IMAGE)" \
                image --severity HIGH,CRITICAL --ignore-unfixed --exit-code 1 "$(IMAGE_REF)"
            displayName: DSO-08 Trivy image scan

          - script: |
              docker run --rm -v /var/run/docker.sock:/var/run/docker.sock -v "$PWD:/out" "$(TRIVY_IMAGE)" \
                image --format cyclonedx --output /out/sbom.cdx.json "$(IMAGE_REF)"
            displayName: DSO-09 CycloneDX SBOM

          # AZURE-DEVOPS-ONLY: Notation with the key in Azure Key Vault.
          # Public Sigstore does not accept Azure DevOps OIDC tokens.
          - task: Notation@0
            displayName: Install Notation
            inputs:
              command: install
              version: $(NOTATION_VERSION)
          - task: Notation@0
            displayName: DSO-10 Sign the image (key stays in Key Vault)
            inputs:
              command: sign
              artifactRefs: $(IMAGE_REF)
              signatureFormat: cose
              plugin: azureKeyVault
              akvPluginVersion: $(AKV_PLUGIN_VERSION)
              azurekvServiceConection: akv-signing       # sic: the task's input name
              keyid: $(NOTATION_KEY_ID)

          # Attach the SBOM to the image as an OCI referrer, then sign it
          - script: |
              set -euo pipefail
              v="$(ORAS_VERSION)"
              curl -sSLo oras.tgz "https://github.com/oras-project/oras/releases/download/v${v}/oras_${v}_linux_amd64.tar.gz"
              curl -sSLo oras.sha "https://github.com/oras-project/oras/releases/download/v${v}/oras_${v}_checksums.txt"
              grep " oras_${v}_linux_amd64.tar.gz$" oras.sha | sed 's/oras_.*/oras.tgz/' | sha256sum -c -
              tar -xzf oras.tgz oras
              refs=$(./oras attach --artifact-type application/vnd.cyclonedx+json \
                --format go-template='{{.reference}}' "$(IMAGE_REF)" sbom.cdx.json)
              echo "##vso[task.setvariable variable=BOM_REFS]$refs"
            displayName: DSO-09 Attach the SBOM to the image (ORAS referrer)
          - task: Notation@0
            displayName: Sign the attached SBOM
            inputs:
              command: sign
              artifactRefs: $(BOM_REFS)
              signatureFormat: cose
              plugin: azureKeyVault
              akvPluginVersion: $(AKV_PLUGIN_VERSION)
              azurekvServiceConection: akv-signing
              keyid: $(NOTATION_KEY_ID)

  # STAGES 5 + 6 - RELEASE GATE and DEPLOY (DSO-11..13)
  # AZURE-DEVOPS-ONLY: the gate is NOT in this YAML. The environment carries
  # its checks (Approvals, Branch control, Required template, Exclusive lock...).
  - stage: Deploy
    dependsOn: Package
    variables:
      IMAGE_REF: $[ stageDependencies.Package.package.outputs['digest.IMAGE_REF'] ]
    jobs:
      - deployment: deploy
        displayName: DSO-11..13 verify, then deploy the digest
        pool:
          vmImage: ubuntu-24.04
        environment: ${{ parameters.deployEnvironment }}
        strategy:
          runOnce:
            deploy:
              steps:
                - checkout: self               # deployment jobs do not check out by default
                  persistCredentials: false
                - task: Docker@2
                  inputs:
                    command: login
                    containerRegistry: acr-wif
                - task: Notation@0
                  inputs:
                    command: install
                    version: $(NOTATION_VERSION)
                - task: Notation@0
                  displayName: DSO-11 Refuse anything not signed with our Key Vault certificate
                  inputs:
                    command: verify
                    artifactRefs: $(IMAGE_REF)
                    trustPolicy: $(Build.SourcesDirectory)/azure-devops/notation/trustpolicy.json
                    trustStore: $(Build.SourcesDirectory)/azure-devops/notation/truststore
                - task: AzureCLI@2
                  displayName: DSO-13 Deploy with workload identity federation (no stored secret)
                  inputs:
                    azureSubscription: azure-wif-prod  # the service connection IS the identity
                    scriptType: bash
                    scriptLocation: inlineScript
                    addSpnToEnvironment: true          # exposes $idToken for other clouds
                    inlineScript: |
                      set -euo pipefail
                      # Replace with your cloud's block from the Cloud login section.
                      echo "Deploying $(IMAGE_REF)"

  # STAGE 7 - VERIFY: DAST against staging (DSO-14)
  - stage: Verify
    dependsOn: Deploy
    jobs:
      - job: dast
        displayName: DSO-14 OWASP ZAP baseline
        pool:
          vmImage: ubuntu-24.04
        steps:
          - checkout: none
          - script: |
              mkdir -p zap && chmod 777 zap
              docker run --rm -v "$PWD/zap:/zap/wrk" "$(ZAP_IMAGE)" \
                zap-baseline.py -t "$(STAGING_URL)" -r zap-report.html -J zap-report.json
            displayName: ZAP baseline
          - publish: zap
            artifact: zap-report
            condition: always()
```

## azure-devops/notation/trustpolicy.json

Deploy refuses any image not signed by this certificate subject.

```json
{
  "version": "1.0",
  "trustPolicies": [
    {
      "name": "devsecops-images",
      "registryScopes": ["contosodevsecops.azurecr.io/classic"],
      "signatureVerification": { "level": "strict" },
      "trustStores": ["ca:devsecops"],
      "trustedIdentities": ["x509.subject: CN=devsecops-signing,O=Contoso,C=CA"]
    }
  ]
}
```
