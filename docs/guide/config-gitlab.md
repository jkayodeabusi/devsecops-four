# Full config: GitLab CI/CD

There are two repositories. The **app project** owns its pipeline in three files. The **security policy project** is owned by the security team, and app developers can't edit or remove it. This is the classic lane only; the AI lane adds `ci/ai.yml` to the same `include:` list.

```text
app-project/
├── .gitlab-ci.yml
├── ci/
│   ├── source.yml        # stage 2, shared
│   └── classic.yml       # stages 3-7
├── app-classic/          # pom.xml, src/, Dockerfile
└── deploy/

security/devsecops-policies/      # separate project, tag v1.0.0
├── .gitlab/security-policies/policy.yml
└── pipeline/enforced-security.yml
```

## .gitlab-ci.yml

```yaml
include:
  - local: ci/source.yml            # stage 2
  - local: ci/classic.yml           # stages 3-7

stages: [source, test, package, deploy, verify]

# DSO-01: run for merge requests and the default branch only, never twice for
# the same commit (branch pipeline + MR pipeline).
workflow:
  rules:
    - if: $CI_PIPELINE_SOURCE == "merge_request_event"
    - if: $CI_COMMIT_BRANCH && $CI_OPEN_MERGE_REQUESTS
      when: never
    - if: $CI_COMMIT_BRANCH == $CI_DEFAULT_BRANCH
    - if: $CI_PIPELINE_SOURCE == "schedule"
  auto_cancel:
    on_new_commit: interruptible    # a newer push cancels an older pipeline

default:
  interruptible: true
  retry:
    max: 1
    when: [runner_system_failure, stuck_or_timeout_failure]   # never retry a failed gate

# DSO-01: every image pinned. Add @sha256:<digest> after each tag before production use.
variables:
  GITLEAKS_IMAGE: ghcr.io/gitleaks/gitleaks:v8.30.1
  SEMGREP_IMAGE: semgrep/semgrep:1.185.0
  CHECKOV_IMAGE: bridgecrew/checkov:3.4.5
  TRIVY_IMAGE: aquasec/trivy:0.76.2
  MAVEN_IMAGE: maven:3.9.9-eclipse-temurin-21
  DOCKER_IMAGE: docker:27.5.1
  DIND_IMAGE: docker:27.5.1-dind
  ALPINE_IMAGE: alpine:3.21
  ZAP_IMAGE: ghcr.io/zaproxy/zaproxy:stable
  COSIGN_VERSION: v3.1.4
  TRIVY_NO_PROGRESS: "true"
  TRIVY_CACHE_DIR: .trivycache/

# Reusable rule sets
.no-schedule: &no-schedule
  if: $CI_PIPELINE_SOURCE == "schedule"
  when: never

.rules-classic:
  rules:
    - *no-schedule
    - changes: [app-classic/**/*, deploy/**/*, ci/classic.yml, ci/source.yml, .gitlab-ci.yml]

.rules-classic-main:
  rules:
    - *no-schedule
    - if: $CI_COMMIT_BRANCH == $CI_DEFAULT_BRANCH
      changes: [app-classic/**/*, deploy/**/*, ci/classic.yml, ci/source.yml, .gitlab-ci.yml]

.rules-any:
  rules:
    - *no-schedule
    - when: on_success

# Install cosign and refuse to run it unless its SHA-256 matches the release.
.cosign-install:
  script:
    - apk add --no-cache curl
    - base="https://github.com/sigstore/cosign/releases/download/$COSIGN_VERSION"
    - curl -sSfL -o /usr/local/bin/cosign "$base/cosign-linux-amd64"
    - curl -sSfL -o cosign_checksums.txt "$base/cosign_checksums.txt"
    - echo "$(grep ' cosign-linux-amd64$' cosign_checksums.txt | cut -d' ' -f1)  /usr/local/bin/cosign" | sha256sum -c -
    - chmod +x /usr/local/bin/cosign
```

## ci/source.yml

```yaml
# Each scanner image sets its tool as ENTRYPOINT. GitLab runs `script:` in a
# shell, so every scanner job resets it with `entrypoint: [""]`.

# DSO-02 Secret scanning (gitleaks)
secrets:gitleaks:
  stage: source
  extends: .rules-any
  image:
    name: $GITLEAKS_IMAGE
    entrypoint: [""]
  variables:
    GIT_DEPTH: "0"
  script:
    - git config --global --add safe.directory "$CI_PROJECT_DIR"
    - mkdir -p reports
    - |
      if [ -n "$CI_MERGE_REQUEST_DIFF_BASE_SHA" ]; then
        RANGE="$CI_MERGE_REQUEST_DIFF_BASE_SHA..$CI_COMMIT_SHA"
      elif [ "$CI_COMMIT_BEFORE_SHA" != "0000000000000000000000000000000000000000" ]; then
        RANGE="$CI_COMMIT_BEFORE_SHA..$CI_COMMIT_SHA"
      else
        RANGE="-1"
      fi
      echo "Scanning commits: $RANGE"
    - gitleaks git --log-opts="$RANGE" --redact --exit-code 1
        --report-format junit --report-path reports/gitleaks.xml .
  artifacts:
    when: always
    paths: [reports/]
    reports:
      junit: reports/gitleaks.xml

# DSO-03 SAST (Semgrep, pinned rulesets, GitLab SAST report)
sast:semgrep:
  stage: source
  extends: .rules-any
  image:
    name: $SEMGREP_IMAGE
    entrypoint: [""]
  variables:
    SEMGREP_SEND_METRICS: "off"
  script:
    - semgrep scan --config p/default --config p/owasp-top-ten
        --error --severity ERROR
        --gitlab-sast-output=gl-sast-semgrep.json
        app-classic
  artifacts:
    when: always
    reports:
      sast: gl-sast-semgrep.json

# DSO-04 SCA (Trivy filesystem scan of the app's dependencies)
sca:classic:
  stage: source
  extends: .rules-classic
  image:
    name: $TRIVY_IMAGE
    entrypoint: [""]
  cache:
    key: trivy-db
    paths: [.trivycache/]
  variables:
    APP: app-classic
  script:
    - mkdir -p reports
    - trivy fs --scanners vuln --severity HIGH,CRITICAL --ignore-unfixed --exit-code 1
        --format template --template "@/contrib/junit.tpl"
        --output "reports/sca-${APP}.xml" "$APP"
  artifacts:
    when: always
    reports:
      junit: reports/sca-*.xml

# DSO-05 IaC and Dockerfile misconfiguration (Checkov)
iac:checkov:
  stage: source
  extends: .rules-any
  image:
    name: $CHECKOV_IMAGE
    entrypoint: [""]
  script:
    - checkov --directory . --framework dockerfile kubernetes terraform
        --output cli --output gitlab_sast --output-file-path console,reports
  artifacts:
    when: always
    paths: [reports/]
    reports:
      sast: reports/results_gitlab_sast.json
```

## ci/classic.yml

```yaml
# STAGE 3 - TEST (DSO-06)
classic:test:
  stage: test
  extends: .rules-classic
  image: $MAVEN_IMAGE
  variables:
    MAVEN_OPTS: "-Dmaven.repo.local=$CI_PROJECT_DIR/.m2/repository"
  cache:
    key: maven-classic
    paths: [.m2/repository/]
  script:
    - mvn --batch-mode --no-transfer-progress -f app-classic/pom.xml verify
  artifacts:
    when: always
    reports:
      junit: app-classic/target/surefire-reports/TEST-*.xml

# STAGE 4 - PACKAGE (DSO-07..10), default branch only
classic:build:
  stage: package
  extends: .rules-classic-main
  image: $DOCKER_IMAGE
  services:
    - name: $DIND_IMAGE
      alias: docker
  variables:
    DOCKER_TLS_CERTDIR: "/certs"
  needs: [secrets:gitleaks, sast:semgrep, sca:classic, iac:checkov, classic:test]
  script:
    - echo "$CI_REGISTRY_PASSWORD" | docker login "$CI_REGISTRY" -u "$CI_REGISTRY_USER" --password-stdin
    - docker build --pull -t "$CI_REGISTRY_IMAGE/classic:$CI_COMMIT_SHA" app-classic
    - docker push "$CI_REGISTRY_IMAGE/classic:$CI_COMMIT_SHA"
    - DIGEST=$(docker inspect --format='{{index .RepoDigests 0}}' "$CI_REGISTRY_IMAGE/classic:$CI_COMMIT_SHA" | cut -d@ -f2)
    - echo "CLASSIC_REF=$CI_REGISTRY_IMAGE/classic@$DIGEST" >> build.env
  artifacts:
    reports:
      dotenv: build.env             # hands CLASSIC_REF to later jobs

classic:image-scan:
  stage: package
  extends: .rules-classic-main
  image:
    name: $TRIVY_IMAGE
    entrypoint: [""]
  needs: [classic:build]
  variables:
    TRIVY_USERNAME: $CI_REGISTRY_USER
    TRIVY_PASSWORD: $CI_REGISTRY_PASSWORD
    TRIVY_AUTH_URL: $CI_REGISTRY
  script:
    - trivy image --severity HIGH,CRITICAL --ignore-unfixed --exit-code 1
        --format template --template "@/contrib/gitlab.tpl"
        --output gl-container-scanning-report.json "$CLASSIC_REF"
  artifacts:
    when: always
    reports:
      container_scanning: gl-container-scanning-report.json

classic:sbom:
  stage: package
  extends: .rules-classic-main
  image:
    name: $TRIVY_IMAGE
    entrypoint: [""]
  needs: [classic:build]
  variables:
    TRIVY_USERNAME: $CI_REGISTRY_USER
    TRIVY_PASSWORD: $CI_REGISTRY_PASSWORD
    TRIVY_AUTH_URL: $CI_REGISTRY
  script:
    - trivy image --format cyclonedx --output gl-sbom-classic.cdx.json "$CLASSIC_REF"
  artifacts:
    paths: [gl-sbom-classic.cdx.json]
    reports:
      cyclonedx: gl-sbom-classic.cdx.json

classic:sign:
  stage: package
  extends: .rules-classic-main
  image: $ALPINE_IMAGE
  needs: [classic:build, classic:image-scan, classic:sbom]
  id_tokens:
    SIGSTORE_ID_TOKEN:
      aud: sigstore
  script:
    - !reference [.cosign-install, script]
    - cosign login "$CI_REGISTRY" -u "$CI_REGISTRY_USER" -p "$CI_REGISTRY_PASSWORD"
    - cosign sign --yes "$CLASSIC_REF"
    - cosign attest --yes --type cyclonedx --predicate gl-sbom-classic.cdx.json "$CLASSIC_REF"

# STAGES 5 + 6 - RELEASE GATE and DEPLOY (DSO-11..13)
classic:deploy:
  stage: deploy
  extends: .rules-classic-main
  image: $ALPINE_IMAGE
  needs: [classic:build, classic:sign]
  when: manual                      # DSO-12: one recorded human decision
  allow_failure: false              # the pipeline waits here instead of passing
  interruptible: false
  resource_group: production        # one deployment at a time
  environment:
    name: production
    deployment_tier: production
  id_tokens:
    CLOUD_ID_TOKEN:                 # DSO-13: OIDC to the cloud
      aud: https://gitlab.com       # set to the audience your cloud trusts
  script:
    - !reference [.cosign-install, script]
    - cosign login "$CI_REGISTRY" -u "$CI_REGISTRY_USER" -p "$CI_REGISTRY_PASSWORD"
    # DSO-11: refuse any image this project's default-branch pipeline did not sign
    - cosign verify "$CLASSIC_REF"
        --certificate-identity "${CI_PROJECT_URL}//.gitlab-ci.yml@refs/heads/${CI_DEFAULT_BRANCH}"
        --certificate-oidc-issuer "${CI_SERVER_URL}"
    # Exchange CLOUD_ID_TOKEN for cloud credentials: see the Cloud login section
    - echo "Deploying $CLASSIC_REF"
    # - kubectl -n app set image deployment/classic app="$CLASSIC_REF"

# STAGE 7 - VERIFY: DAST against staging (DSO-14)
classic:dast:
  stage: verify
  extends: .rules-classic-main
  image: $ZAP_IMAGE
  needs: [classic:deploy]
  script:
    - mkdir -p /zap/wrk
    - zap-baseline.py -t "$STAGING_URL" -r zap-report.html -I || rc=$?
    - cp /zap/wrk/zap-report.html "$CI_PROJECT_DIR/" || true
    - exit ${rc:-0}
  artifacts:
    when: always
    paths: [zap-report.html]
```

## Policy project: .gitlab/security-policies/policy.yml

GitLab Ultimate. Link it under Group → Secure → Policies.

```yaml
# 1. Pipeline execution policy: inject jobs every pipeline must run
pipeline_execution_policy:
  - name: Enforce secret scan
    description: Every pipeline in the group runs gitleaks.
    enabled: true
    pipeline_config_strategy: inject_policy
    content:
      include:
        - project: security/devsecops-policies
          file: pipeline/enforced-security.yml
          ref: v1.0.0                    # pin the policy CI file to a release tag
    policy_scope:
      projects:
        including: []                    # empty = every linked project

# 2. Merge request approval policy: new Critical/High findings need security sign-off
approval_policy:
  - name: Security approval for new Critical or High findings
    description: Newly detected Critical/High findings need a security approver.
    enabled: true
    rules:
      - type: scan_finding
        branch_type: protected
        scanners: [secret_detection, sast, dependency_scanning, container_scanning]
        vulnerabilities_allowed: 0
        severity_levels: [critical, high]
        vulnerability_states: [newly_detected]
    actions:
      - type: require_approval
        approvals_required: 1
        group_approvers: [security/appsec-reviewers]
    approval_settings:
      block_branch_modification: true
      prevent_pushing_and_force_pushing: true
      prevent_approval_by_author: true
      prevent_approval_by_commit_author: true

# 3. Scan execution policy: GitLab's own scanners on every MR and nightly
scan_execution_policy:
  - name: Built-in scanners on every MR and nightly
    description: Secret detection, SAST and dependency scanning, plus a nightly container scan.
    enabled: true
    rules:
      - type: pipeline
        branch_type: all
      - type: schedule
        branch_type: default
        cadence: "17 6 * * *"
    actions:
      - scan: secret_detection
      - scan: sast
      - scan: dependency_scanning
      - scan: container_scanning
```

## Policy project: pipeline/enforced-security.yml

```yaml
# Runs in the reserved .pipeline-policy-pre stage of EVERY pipeline in scope,
# before project jobs. Project YAML cannot remove, skip or override it.
policy:gitleaks:
  stage: .pipeline-policy-pre
  image:
    name: ghcr.io/gitleaks/gitleaks:v8.30.1      # add @sha256 digest before use
    entrypoint: [""]
  variables:
    GIT_DEPTH: "0"
  script:
    - git config --global --add safe.directory "$CI_PROJECT_DIR"
    - |
      if [ -n "$CI_MERGE_REQUEST_DIFF_BASE_SHA" ]; then RANGE="$CI_MERGE_REQUEST_DIFF_BASE_SHA..HEAD"; else RANGE="HEAD~1..HEAD"; fi
    - gitleaks git --log-opts="$RANGE" --redact --exit-code 1 --report-format junit --report-path gl-policy-gitleaks.xml .
  artifacts:
    when: always
    reports:
      junit: gl-policy-gitleaks.xml
```
