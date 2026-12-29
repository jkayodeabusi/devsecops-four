# DevSecOps on four CI/CD platforms: same 8 gates, four engines

**By John Kayode-Abusi, cybersecurity practitioner (SecureTechWithJKA).**

This comparison runs one DevSecOps model on GitHub Actions, GitLab CI/CD, Azure DevOps and Jenkins, with a classic pipeline (Java + Maven) and an AI-workload pipeline (Python agent + RAG) on each. The eight stages, control IDs and open-source scanners are the same everywhere, so each platform's own strengths and gaps stand out. Every pipeline marks those platform-only features in comments (`GITHUB-ONLY`, `GITLAB-ONLY`, `AZURE-DEVOPS-ONLY`, `JENKINS-ONLY`).

The video uses a picture-in-picture layout: the comparison animation fills the main frame, and an inset shows either the stage tracker or the face cam.

> This is a new, separate set of files. The Part 1 (GitHub) and Part 2 (GitLab) deliverables are unchanged; the `github/` and `gitlab/` folders here start from copies of them and add the platform-only features.

## 1. The one-line difference

| Platform | Who controls the pipeline | One-line takeaway |
|---|---|---|
| **GitHub Actions** | The workflow author, within org rulesets and policies | Strongest built-in supply-chain story: SHA pinning policy, keyless signing, artifact attestations |
| **GitLab CI/CD** | The project, plus security policies it cannot remove | Security team can enforce jobs and approvals from a separate policy project (Ultimate) |
| **Azure DevOps** | The security team's extends template, enforced by checks on resources | Gates live on environments and service connections, outside the YAML |
| **Jenkins** | You: controller, plugins, library, identity provider | Total control and air-gap friendly, at the cost of owning every security control yourself |

## 2. Platform-only features at a glance

| Stage | GitHub | GitLab | Azure DevOps | Jenkins |
|---|---|---|---|---|
| 1 Pre-flight | An org policy can require SHA pinning, so an unpinned action fails before it runs | A pipeline execution policy injects jobs that developers cannot delete | A Required template check blocks any run that does not extend the approved template | You own the controller: plugin CVEs and fork-PR trust settings are your supply chain |
| 2 Source | dependency-review-action blocks a vulnerable dependency in the pull request diff | A merge request approval policy forces security sign-off on new Critical findings | GitHub's scanning engine runs inside Azure Repos, sold as Secret Protection and Code Security | No built-in scanner or findings view: plugins assemble it, and you maintain them |
| 3 Test | Rulesets enforce required checks across every repository in the org | Merge trains test each MR against the changes queued ahead of it | Test analytics flag flaky tests across runs | disableConcurrentBuilds(abortPrevious: true) and milestone cancel superseded builds |
| 4 Package | Built-in artifact attestations (SLSA provenance) with one action | Public Sigstore trusts GitLab.com only; self-managed needs its own Sigstore stack | Public Sigstore does not trust Azure DevOps tokens, so it signs with Notation and Key Vault | Jenkins can mint OIDC tokens, but no public signer trusts them: sign with a KMS key |
| 5 Release gate | Custom deployment protection rules let an external app approve or reject | Deploy freezes block deploys during set windows (approval rules need Premium) | Checks are configured on the environment, outside the YAML, so pipeline authors cannot edit them | The approval is pipeline code: folder RBAC is what stops self-approval |
| 6 Deploy | The token subject can be pinned to one environment, e.g. repo:org/app:environment:production | The agent for Kubernetes pulls changes, so CI never holds cluster credentials | The identity belongs to the service connection, so the checks go on the connection | Jenkins is the identity provider: you publish the issuer and design the claims |
| 7 Verify | Every tool's SARIF lands in one Security tab | DAST and API fuzzing are built in (Ultimate) | The next stage waits on live Azure Monitor alerts, not just test results | Any job can trigger any other: verification can span teams' pipelines |
| 8 Operate | Dependabot opens the fix pull request for you | One vulnerability record with a status, from MR to production | Defender for Cloud maps code findings to the running cloud resources | No triage view built in: send findings to DefectDojo or your SIEM |

## 3. Stage by stage (classic)

### Stage 1 · Pre-flight (DSO-01)

**Same on all four:** Pin every dependency of the pipeline itself, least-privilege identity, one run per change.

| Platform | How it does it | What only this platform does |
|---|---|---|
| **GitHub Actions** | Actions pinned to a full commit SHA; permissions: per job, read-only default; concurrency cancels stale runs | An org policy can require SHA pinning, so an unpinned action fails before it runs |
| **GitLab CI/CD** | Images pinned by digest; CI/CD Components pinned to a version; workflow:rules plus auto_cancel | A pipeline execution policy injects jobs that developers cannot delete *(Ultimate)* |
| **Azure DevOps** | Pipeline extends an approved template; Templates repo pinned to a tag; Org settings limit Marketplace tasks | A Required template check blocks any run that does not extend the approved template |
| **Jenkins** | @Library pinned to a release tag; Plugins pinned in plugins.txt; Configuration as Code (JCasC) | You own the controller: plugin CVEs and fork-PR trust settings are your supply chain |

### Stage 2 · Source (DSO-02..05)

**Same on all four:** Secrets, SAST, dependency scan, IaC scan: gitleaks · Semgrep · Trivy fs · Checkov.

| Platform | How it does it | What only this platform does |
|---|---|---|
| **GitHub Actions** | CodeQL plus SARIF from every tool; Findings in the Security tab; Push protection for secrets | dependency-review-action blocks a vulnerable dependency in the pull request diff |
| **GitLab CI/CD** | Reports in the MR security widget; Built-in SAST and Secret Detection templates; Secret push protection | A merge request approval policy forces security sign-off on new Critical findings *(Ultimate)* |
| **Azure DevOps** | GitHub Advanced Security tasks for Azure Repos; CodeQL and dependency scanning tasks; Branch policy: build validation | GitHub's scanning engine runs inside Azure Repos, sold as Secret Protection and Code Security |
| **Jenkins** | Scanners run as pod containers; Warnings NG renders SARIF; Quality gates fail the build | No built-in scanner or findings view: plugins assemble it, and you maintain them |

### Stage 3 · Test (DSO-06)

**Same on all four:** Unit tests with JUnit results on the change request.

| Platform | How it does it | What only this platform does |
|---|---|---|
| **GitHub Actions** | Matrix jobs; Required status checks in a ruleset; Merge queue | Rulesets enforce required checks across every repository in the org |
| **GitLab CI/CD** | junit report in the MR; parallel:matrix; Pipelines must succeed | Merge trains test each MR against the changes queued ahead of it |
| **Azure DevOps** | PublishTestResults@2; Tests tab and analytics; Build validation policy | Test analytics flag flaky tests across runs |
| **Jenkins** | junit step; parallel stages; stash and unstash | disableConcurrentBuilds(abortPrevious: true) and milestone cancel superseded builds |

### Stage 4 · Package (DSO-07..10)

**Same on all four:** Build once, scan the image with Trivy, CycloneDX SBOM, sign the digest.

| Platform | How it does it | What only this platform does |
|---|---|---|
| **GitHub Actions** | Keyless Cosign via public Sigstore; Build provenance attestation; gh attestation verify | Built-in artifact attestations (SLSA provenance) with one action |
| **GitLab CI/CD** | Keyless Cosign with id_tokens; Built-in container registry; SBOM feeds the dependency list | Public Sigstore trusts GitLab.com only; self-managed needs its own Sigstore stack |
| **Azure DevOps** | Notation@0 task; Signing key in Azure Key Vault; Signature stored next to the image in ACR | Public Sigstore does not trust Azure DevOps tokens, so it signs with Notation and Key Vault |
| **Jenkins** | Cosign with a cloud KMS key; awskms://, azurekms://, gcpkms://; fingerprint every artifact | Jenkins can mint OIDC tokens, but no public signer trusts them: sign with a KMS key |

### Stage 5 · Release gate (DSO-11..12)

**Same on all four:** Verify the signature, then one recorded human approval.

| Platform | How it does it | What only this platform does |
|---|---|---|
| **GitHub Actions** | Environment required reviewers; Deployment branch policy; Prevent self-review | Custom deployment protection rules let an external app approve or reject |
| **GitLab CI/CD** | Protected environment; Deployment approval rules; Deploy freeze windows | Deploy freezes block deploys during set windows (approval rules need Premium) *(Premium)* |
| **Azure DevOps** | Environment approvals; Branch control, business hours; Exclusive lock, REST or Azure Monitor checks | Checks are configured on the environment, outside the YAML, so pipeline authors cannot edit them |
| **Jenkins** | input with a submitter group; lock() on the environment; Timeout on the approval | The approval is pipeline code: folder RBAC is what stops self-approval |

### Stage 6 · Deploy (DSO-13)

**Same on all four:** Short-lived OIDC credentials to EKS · AKS · GKE · OKE, deploy by digest.

| Platform | How it does it | What only this platform does |
|---|---|---|
| **GitHub Actions** | id-token: write; Subject names repo and environment; Official login actions for each cloud | The token subject can be pinned to one environment, e.g. repo:org/app:environment:production |
| **GitLab CI/CD** | id_tokens with a custom audience; Subject names project and branch; Optional agent for Kubernetes | The agent for Kubernetes pulls changes, so CI never holds cluster credentials |
| **Azure DevOps** | Workload identity federation service connection; AWS Toolkit with useOIDC; idToken for GCP and OCI | The identity belongs to the service connection, so the checks go on the connection |
| **Jenkins** | OpenID Connect Provider plugin; Issuer https://<jenkins>/oidc; Claim templates for sub | Jenkins is the identity provider: you publish the issuer and design the claims |

### Stage 7 · Verify (DSO-14)

**Same on all four:** OWASP ZAP baseline against staging.

| Platform | How it does it | What only this platform does |
|---|---|---|
| **GitHub Actions** | ZAP baseline job; SARIF to code scanning; Issues from findings | Every tool's SARIF lands in one Security tab |
| **GitLab CI/CD** | DAST template or ZAP; API fuzzing; Operational container scanning | DAST and API fuzzing are built in (Ultimate) *(Ultimate)* |
| **Azure DevOps** | ZAP in a container; Query Azure Monitor alerts check; Gate the next stage on health | The next stage waits on live Azure Monitor alerts, not just test results |
| **Jenkins** | ZAP stage; cron-triggered verify job; Downstream build step | Any job can trigger any other: verification can span teams' pipelines |

### Stage 8 · Operate (DSO-15)

**Same on all four:** Monitoring, alerting, vulnerability triage.

| Platform | How it does it | What only this platform does |
|---|---|---|
| **GitHub Actions** | Security overview; Dependabot alerts and updates; Audit log streaming | Dependabot opens the fix pull request for you |
| **GitLab CI/CD** | Vulnerability Report; Security Dashboard; Audit events | One vulnerability record with a status, from MR to production |
| **Azure DevOps** | Advanced Security overview; Defender for Cloud DevOps security; Audit streams | Defender for Cloud maps code findings to the running cloud resources |
| **Jenkins** | Audit Trail plugin; Prometheus metrics; Controller hardening | No triage view built in: send findings to DefectDojo or your SIEM |

## 4. The AI lane on each platform

**Same on all four:** modelscan · model_signing · promptfoo · garak · pytest agent/RAG/guardrail suites · CycloneDX AIBOM. OWASP Top 10 for Agentic Applications 2026 mapping: AI-06/AI-09 → ASI01; AI-07 → ASI02, ASI03, ASI05, ASI07, ASI08, ASI09; AI-08 → ASI06; model signing and the AIBOM → ASI04.

### AI · Stage 2 · Source (AI-01..03)

Data and weights are code. Signing the model hits the same identity question as signing the image.

| Platform | How it does it | What only this platform does |
|---|---|---|
| **GitHub Actions** | Weights in Git LFS; model_signing verify sigstore; Identity = workflow path | Keyless model signature tied to the workflow file that produced it |
| **GitLab CI/CD** | Model Registry, MLflow-compatible; Model version linked to its CI job; model_signing verify sigstore | Model Registry is built in on every tier |
| **Azure DevOps** | Model from Azure ML or Foundry registry; Workload identity, no key; model_signing verify key | No public keyless option: the model is verified against a public key exported from Key Vault |
| **Jenkins** | Model from an internal artifact repo; fingerprint the weights; model_signing verify key | Fingerprints show exactly which build used which weights |

### AI · Stage 3 · Test (AI-05..09)

Same red-team suites. The difference is where the model runs and how the job gets a key.

| Platform | How it does it | What only this platform does |
|---|---|---|
| **GitHub Actions** | promptfoo against GitHub Models; permissions: models: read; Matrix of suites | Evals call GitHub Models with the job token, so there is no API key to store |
| **GitLab CI/CD** | Key from GitLab Secrets Manager; parallel:matrix suites; Policy injects the red-team job | Secrets Manager gives a key only to jobs that request it *(Premium)* |
| **Azure DevOps** | Foundry AI Red Teaming Agent; azure-ai-evaluation[redteam] (PyRIT); Workload identity to Foundry | Managed red teaming scores attack success rate and stores it in Foundry |
| **Jenkins** | GPU pod runs the model locally; garak and promptfoo hit localhost; Air-gapped friendly | Prompts and model outputs never leave your network |

### AI · Stage 4 · Package (AI-04)

The AIBOM travels with the image as a signed statement, each platform in its own format.

| Platform | How it does it | What only this platform does |
|---|---|---|
| **GitHub Actions** | actions/attest with ML-BOM predicate; gh attestation verify; Keyless | The AIBOM becomes a GitHub attestation you can query by predicate type |
| **GitLab CI/CD** | cosign attest ML-BOM; Register the model version; Linked to the pipeline | The model version, its pipeline and its AIBOM are linked in one place |
| **Azure DevOps** | oras attach the AIBOM to the image; notation sign the AIBOM; Key in Key Vault | OCI referrers in ACR keep the AIBOM and its signature next to the image |
| **Jenkins** | cosign attest with KMS key; archiveArtifacts + fingerprint; Build page keeps evidence | The build record is the evidence trail: keep it with a retention policy |

### AI · Stage 5 · Release gate (AI-10)

One approval covers code risk and AI risk. The AI risk owner is in it on every platform.

| Platform | How it does it | What only this platform does |
|---|---|---|
| **GitHub Actions** | production-ai environment; AI risk owner as reviewer; Evidence in the job summary | The reviewer sees the AI evidence summary on the run page before approving |
| **GitLab CI/CD** | production-ai protected env; Approval rule for AI risk owners; Evidence as artifact | Separate approval rules for the release group and the AI risk group *(Premium)* |
| **Azure DevOps** | Approvals on production-ai; Invoke REST API check; Required template still enforced | A REST check can query your AI risk register before the stage starts |
| **Jenkins** | input submitter: ai-risk-owners; Evidence shown in the prompt; lock('production-ai') | Approval and evidence live on one build page |

### AI · Stage 7 · Verify (Nightly)

The broad red team runs at night, off the merge path, against staging.

| Platform | How it does it | What only this platform does |
|---|---|---|
| **GitHub Actions** | schedule: cron workflow; garak + promptfoo full; Findings become issues | Scheduled workflows run only from the default branch |
| **GitLab CI/CD** | Pipeline schedule; Scan execution policy schedule; Staging-scoped secret | A policy can schedule the scan for every project at once *(Ultimate)* |
| **Azure DevOps** | schedules: cron in YAML; Foundry red-team scan; Results tracked in Foundry | Scan history lives in the Foundry project next to the model |
| **Jenkins** | cron trigger; Runs on idle GPU nodes overnight; Results to DefectDojo | Night runs use your own idle GPU capacity |

## 5. Signing: why the four platforms split

Signing is where the platforms differ most, because keyless signing needs a public
signer that trusts the CI system's identity tokens.

| Platform | Image signing | Model signing | Verify at deploy |
|---|---|---|---|
| GitHub Actions | Keyless Cosign (public Sigstore trusts `token.actions.githubusercontent.com`) + `actions/attest-build-provenance` | `model_signing ... sigstore`, identity = workflow path | `cosign verify` + `gh attestation verify` |
| GitLab CI/CD | Keyless Cosign with `id_tokens` (public Sigstore trusts **GitLab.com** only; self-managed needs its own Sigstore) | `model_signing ... sigstore` | `cosign verify` with the project/branch identity |
| Azure DevOps | `Notation@0` with the key in Azure Key Vault; SBOM/AIBOM attached with ORAS and signed | `model_signing ... key`, public key from Key Vault | `Notation@0 verify` with `trustpolicy.json` |
| Jenkins | Cosign with a cloud KMS key (`awskms://`, `azurekms://`, `gcpkms://`, `hashivault://`) | `model_signing ... key`, public key in the shared library | `cosign verify --key <kms uri>` |

Public Sigstore trusts a fixed list of identity providers. Azure DevOps and self-hosted Jenkins
tokens are not on it, which is why those two use a managed key. OCI has no Cosign KMS URI;
use HashiCorp Vault transit (`hashivault://`) or sign with another cloud's KMS.

## 6. Cloud login without stored keys (all four clouds)

| Platform | AWS (EKS) | Azure (AKS) | GCP (GKE) | OCI (OKE) |
|---|---|---|---|---|
| GitHub Actions | `configure-aws-credentials` + role trust on `repo:...:environment:production` | `azure/login` federated credential | `google-github-actions/auth` + WIF | OCI IAM token exchange |
| GitLab CI/CD | `id_tokens` → `assume-role-with-web-identity` | `az login --federated-token` | WIF provider on GitLab issuer | OCI IAM token exchange |
| Azure DevOps | AWS Toolkit 1.15+ service connection with **use OIDC** | Workload identity federation service connection | `idToken` from `AzureCLI@2` (`addSpnToEnvironment`) → WIF | `idToken` → OCI IAM token exchange |
| Jenkins | OIDC Provider plugin, `AWS_WEB_IDENTITY_TOKEN_FILE` + `AWS_ROLE_ARN` | `az login --federated-token` (audience `api://AzureADTokenExchange`) | `external_account` credential file | OCI IAM token exchange |

## 7. What is in this folder

| Path | Contents |
|---|---|
| `github/.github/workflows/` | `devsecops-classic.yml`, `devsecops-ai.yml`, `ai-redteam-nightly.yml`, plus `dependabot.yml`. Adds artifact attestations, AIBOM attestation and GitHub Models evals |
| `gitlab/.gitlab-ci.yml`, `gitlab/ci/` | Part 2 pipelines plus `ci/gitlab-native.yml` (Model Registry, agent for Kubernetes) and Secrets Manager for model keys |
| `gitlab/policies/` | Security policy project: pipeline execution, merge request approval and scan execution policies, and the enforced jobs |
| `gitlab/scripts/register_model.py` | Registers the signed model version in the GitLab Model Registry (MLflow client) |
| `azure-devops/templates/secure-pipeline.yml` | The extends template that owns every security stage |
| `azure-devops/azure-pipelines-*.yml` | Classic, AI and nightly pipelines (the first two only extend the template) |
| `azure-devops/notation/` | Notation trust policy and trust store layout |
| `azure-devops/scripts/foundry_redteam.py` | Foundry AI Red Teaming Agent run with an attack-success-rate gate |
| `jenkins/Jenkinsfile.*` | Classic, AI and nightly declarative pipelines |
| `jenkins/shared-library/` | `vars/` security steps and `resources/keys/` trusted public keys |
| `jenkins/pod-templates/` | Kubernetes agent pods (scanner containers; GPU pod with a local model) |
| `jenkins/casc/jenkins.yaml`, `jenkins/plugins.txt` | Controller as code and the plugin list |
| `shared/scripts/build_aibom.py` | CycloneDX 1.6 AIBOM builder used by every platform |
| `comparison/comparison.json` | Single source for this README, the animation and the deck |
| `animation/index.html` | 16:9 comparison animation |
| `deck/` | Animated PowerPoint deck and its build scripts |

## 8. One-time setup per platform

**GitHub Actions**
- Organization policy: allow only listed actions and **require full-length commit SHA pinning**.
- Environments `production`, `production-ai` (AI risk owner as reviewer), `staging`; deployment branch policy `main`.
- Rulesets: required checks from both workflows, merge queue optional.
- Secret `TEST_MODEL_API_KEY` (production model tests); GitHub Models needs no secret (`permissions: models: read`).

**GitLab CI/CD**
- Protected environments `production`, `production-ai`, `staging`; approval rules (Premium).
- Security policy project linked to the group (Ultimate): copy `gitlab/policies/` into it, tag `v1.0.0`.
- Secrets Manager secrets `test-model-api-key`, `staging-model-api-key` (scoped to `staging`), `mlflow-tracking-token` (Premium/Ultimate; GA in 19.5).
- Pipeline schedule with `REDTEAM_NIGHTLY=true`; optional GitLab agent `prod-agent` with `ci_access` for this project.
- GitLab.com for keyless signing; self-managed needs a self-hosted Sigstore stack.

**Azure DevOps**
- Templates repository `Security/pipeline-templates` with `templates/secure-pipeline.yml`, tagged `v1.0.0`.
- Environments `production`, `production-ai` with checks: Approvals, Branch control (`refs/heads/main`), **Required template**, Exclusive lock, optional Business hours, Invoke REST API, Query Azure Monitor alerts.
- Service connections (workload identity federation): `acr-wif`, `akv-signing`, `azure-wif-prod`, `azure-wif-readonly`, `azure-wif-foundry`; AWS Toolkit connection with **use OIDC** if deploying to EKS. Put the Required template check on the connections too.
- Variable groups linked to Key Vault: `ai-test-keys`, `ai-staging-keys`; variables `AKV_NAME`, `NOTATION_KEY_ID`, `AZURE_AI_PROJECT`, `STAGING_URL`, `APP_CHAT_URL`.
- GitHub Advanced Security for Azure DevOps (Secret Protection and Code Security) on the repositories; Build validation branch policy on `main`.
- Organization settings: limit Marketplace tasks, restrict job authorization scope to the current project, protect repository access in YAML pipelines.

**Jenkins**
- Apply `casc/jenkins.yaml`; install `plugins.txt` and freeze versions; keep `oidc-provider` patched (CVE-2025-47884).
- Shared library repository with `vars/` and `resources/keys/model-signing.pub`, tagged `v1.4.0`.
- OIDC: set the Jenkins URL, add claim templates (`sub` naming folder/job/branch), create `oidc-aws`, `oidc-azure`, `oidc-gcp`, `oidc-oci` credentials, and trust `https://<jenkins>/oidc` in each cloud.
- Folder RBAC: only `release-approvers` and `ai-risk-owners` may submit the production inputs.
- Multibranch branch source: trust only contributors with write permission for fork PRs.
- Kubernetes cloud with a GPU node pool labelled `accelerator=nvidia`; lockable resources `production`, `production-ai`.

## 9. Files every app repository needs

```
app-classic/   pom.xml, src/…, Dockerfile
app-ai/        Dockerfile, requirements-ci.lock (hash-pinned), MODEL_CARD.md (with "Version: x.y.z")
               models/agent-model/ + agent-model.sig (Git LFS)   [Jenkins: plus a Modelfile]
               tests/{data,agent_security,rag,guardrails,unit}/
               promptfooconfig.yaml, redteam-pr.yaml, redteam-full.yaml, redteam/garak-nightly.yaml
shared/scripts/build_aibom.py
```

## 10. Break-it demos (same on all four)

1. **Canary AWS key** in a change → gitleaks fails at Source on every platform. Show where each one reports it:
   GitHub Security tab, GitLab MR widget (and the approval policy), Azure DevOps Advanced Security alerts + PR annotation,
   Jenkins "Security findings" (Warnings NG).
2. **Unauthorized agent tool** (`send_email`) → the agent-security suite fails before packaging on every platform.
3. **Platform-only twist**
   - GitHub: change one action from a SHA to a tag (`@v4`) → the org SHA-pinning policy fails the run before any step executes.
   - GitLab: delete the gitleaks job from `.gitlab-ci.yml` → the policy job still runs.
   - Azure DevOps: remove `extends:` → the Required template check stops the deploy.
   - Jenkins: request `@Library('devsecops-lib@main')` → refused, because version override is off.

## 11. Validation done

- GitHub workflows: `actionlint` clean.
- GitLab: structural check of all 27 jobs (stages, `needs`, `extends`, `!reference`), `yamllint`.
- Azure DevOps: `yamllint`, YAML structure parsed; template expressions need a real Azure DevOps run to expand.
- Jenkins: `npm-groovy-lint` (CodeNarc) parses every Jenkinsfile and library step; pod templates and JCasC pass `yamllint`.
- Python helpers compile. Pipelines were not executed on live platforms; image digests are to be added before recording.

## 12. Palette

Background `#E3E4E5` · graphite `#24262A` · crimson accent `#B5121B` (kickers, once per slide) · muted `#56595E` ·
rules `#A9ABAF` · light boxes `#EDEEEF` · text on dark `#D5D7DA` · muted on dark `#A9ACB0` · highlights `#F28B82`.

---

*Created by John Kayode-Abusi, SecureTechWithJKA.*
