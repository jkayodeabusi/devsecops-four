# Doing DevSecOps Engineering Across Leading CI/CD Workflow

By John Kayode-Abusi, cybersecurity practitioner · @SecureTechWithJKA

## The story in one page

The CI/CD pipeline is the most trusted machine a software team owns, so it has to be built like a security control. It holds cloud credentials, signs releases and pushes to production. Whoever controls the pipeline controls what customers run.

Attackers know this. In 2020 the SolarWinds build system was compromised, and signed updates carried a backdoor to thousands of customers. In 2021 a modified Codecov uploader script quietly sent CI environment variables, secrets included, to an attacker. In March 2025 the popular `tj-actions/changed-files` GitHub Action was retagged to malicious code, and it printed secrets into public build logs. None of these teams wrote vulnerable application code. The weak point was the delivery path.

DevSecOps answers this by putting the checks inside the path itself. Every change goes through the same gates, in the same order, every time. A gate either passes with evidence or stops the release. Nobody has to remember to run a scan.

The series makes one claim and proves it four times: **the same eight-stage secure pipeline can be built on GitHub Actions, GitLab CI/CD, Azure DevOps and Jenkins.** The stages and controls stay the same. Only the syntax and the native features change.

The story runs in three acts:

1. **The model.** Eight stages, 15 controls (DSO-01 to DSO-15). This is what "secure" means, independent of any tool.
2. **The build.** The same model as one classic pipeline, annotated where each platform differs. An AI lane then adds 11 controls for a model-powered app (AI-01 to AI-11).
3. **The proof.** Break it on purpose: push a fake secret, a vulnerable library or an unsigned image, and watch the matching gate stop it.

The takeaway for the viewer is that a cybersecurity practitioner doesn't need to master four tools separately. Learn the controls once, then learn how each platform expresses them.

## The scenario the series follows

One company, two apps, four CI/CD platforms. This setup is common after acquisitions and team reorganizations.

- **The classic app** is an order-tracking API in Java with Maven, packaged as a container image and deployed to Kubernetes.
- **The AI app** is a customer-support agent in Python. It answers questions from company documents (RAG) and can call a few tools, such as looking up an order.
- **The platforms.** The product team is on GitHub, the acquired logistics team runs GitLab, finance runs on Azure DevOps, and the on-prem plant systems team runs Jenkins.
- **The clouds.** Workloads land on EKS (AWS), AKS (Azure), GKE (GCP) or OKE (OCI), depending on the team.

The CISO asks one question: *"Can every team prove that what runs in production is exactly what passed our checks?"* The series answers yes on all four platforms. It uses the same 15 controls, the same open-source scanners and the same evidence: SARIF findings, an SBOM, a signature and a recorded approval.

When you explain it, keep coming back to that question. Each stage adds one piece of proof.

## The model: 8 stages, 15 controls

Every pipeline in the series runs these eight stages in this order. Each control has an ID, so a finding, a slide and a line of YAML all point to the same thing.

| Stage | Controls | What the pipeline does | What it stops |
| --- | --- | --- | --- |
| 1 Pre-flight | DSO-01 | Pins every action, image and template to an exact version. Gives each job the least access it needs. Runs one pipeline per change. | A hijacked third-party action, like tj-actions in 2025 |
| 2 Source | DSO-02 secrets · DSO-03 SAST · DSO-04 dependencies · DSO-05 IaC | gitleaks, Semgrep or CodeQL, Trivy fs and Checkov scan the change before it merges | Leaked keys, injectable code, known-vulnerable libraries, open buckets |
| 3 Test | DSO-06 | Unit and integration tests, with results on the pull or merge request | Broken behaviour reaching a build |
| 4 Package | DSO-07 build · DSO-08 image scan · DSO-09 SBOM · DSO-10 sign | Builds the image once, scans it with Trivy, writes a CycloneDX SBOM and signs the image digest | A vulnerable base image; an image nobody can trace |
| 5 Release gate | DSO-11 policy · DSO-12 approval | Verifies the signature, then records one human approval | An unsigned or swapped image; an unreviewed release |
| 6 Deploy | DSO-13 | Logs in to the cloud with a short-lived OIDC token and deploys by digest, never by tag | Stolen long-lived cloud keys; a retagged image |
| 7 Verify | DSO-14 | OWASP ZAP baseline scan against staging | Missing security headers and other runtime issues |
| 8 Operate | DSO-15 | Monitoring, alerting and vulnerability triage after release | Drift and new CVEs in software already running |

Two rules hold the model together:

- **Build once, promote the digest.** The image that was scanned and signed is the image that's deployed. A digest (`sha256:...`) can't be moved the way a tag can.
- **No stored cloud keys.** The pipeline proves who it is with an OIDC token that expires in minutes. Section *Cloud login* covers all four clouds.

## How to read a pipeline file

Every pipeline file answers the same seven questions, whatever the platform calls them. Learn these once and any of the four files becomes readable.

| Question | GitHub Actions | GitLab CI/CD | Azure DevOps | Jenkins |
| --- | --- | --- | --- | --- |
| Where does the file live? | `.github/workflows/*.yml` | `.gitlab-ci.yml` at the repo root | `azure-pipelines.yml` (any path, linked in the UI) | `Jenkinsfile` at the repo root |
| When does it run? | `on:` (pull\_request, push, schedule) | `workflow: rules:` | `trigger:`, `pr:`, `schedules:` | `triggers {}` or the multibranch job |
| What can it touch? | `permissions:` per job | Job token scope plus protected variables | Service connections plus their checks | Credentials plus folder RBAC |
| What are the units of work? | `jobs:` with `steps:` | `stages:` plus jobs | `stages:` with `jobs:` and `steps:` | `stages { stage { steps } }` |
| In what order? | `needs:` | `stage:` order plus `needs:` | `dependsOn:` | Order in the file, plus `parallel` |
| Where does it run? | `runs-on:` | `image:` plus runner tags | `pool:` | `agent { kubernetes {...} }` |
| Who approves production? | `environment:` with required reviewers | Protected environment plus approval rules | Environment checks | `input` with `submitter` |

Three habits show up in every file in this series:

1. **Everything is pinned.** Actions by commit SHA, images by `@sha256:` digest, templates and libraries by release tag.
2. **Least privilege per job.** The default is read-only. A job asks for write access only for what it does, such as pushing an image.
3. **Gates fail closed.** Each scanner has an explicit `exit-code: 1` or `--exit-code 1`. Without it, the scan reports problems but the pipeline still goes green.

## GitHub Actions

GitHub has the strongest built-in supply-chain story. It can force SHA pinning across the org, sign keylessly with public Sigstore, and store artifact attestations with one action. Full files: [Full config: GitHub](config-github.md)

### Set it up

1. **Add the files.** Put `.github/workflows/devsecops-classic.yml` and `.github/dependabot.yml` in the repo. Put the Java app in `app-classic/`, with a Dockerfile whose base image is pinned by digest.
2. **Lock down actions.** Go to Org settings → Actions → General. Allow only selected actions, and turn on the policy that requires full-length commit SHA pinning.
3. **Turn on scanning.** Go to Repo settings → Advanced Security. Turn on code scanning, secret scanning and push protection. Private repos need GitHub Code Security and Secret Protection.
4. **Create the environments.** Create `production` with required reviewers, *Prevent self-review* and a deployment branch rule for `main`. Create `staging` too.
5. **Protect main with a ruleset.** Require a pull request, and require the status checks DSO-02, DSO-03, DSO-04, DSO-05 and DSO-06. Block force pushes.
6. **Add the variable.** Create the repo variable `STAGING_URL`. No cloud secret is needed, because the deploy job uses OIDC.
7. **Trust GitHub in your cloud.** Set up the OIDC trust for one of EKS, AKS, GKE or OKE (see *Cloud login*).
8. **First run.** Open a pull request and watch the Source and Test checks appear. Merge it, and the run builds, signs, then pauses for approval at `production`.

### Walk through the file

| Job | Stage | What to point at |
| --- | --- | --- |
| top of file | 1 Pre-flight | `permissions: contents: read` as the default, `concurrency` cancelling stale runs, every `uses:` pinned to a 40-character SHA |
| `secrets` | 2 Source | gitleaks is downloaded and its checksum checked before it runs. It scans only the new commits and redacts the secret in the log |
| `sast` | 2 Source | CodeQL v4 with `security-extended`. Only this job gets `security-events: write` |
| `sca` | 2 Source | `dependency-review-action` fails the PR if it *adds* a High vulnerability or a GPL-3.0 license |
| `iac` | 2 Source | Trivy config scan. `exit-code: "1"` is what turns the report into a gate |
| `test` | 3 Test | `mvn verify` runs once. JUnit reports are kept as evidence |
| `package` | 4 Package | Runs on `push` only, after all gates. Build, push, capture the digest, Trivy image scan, SBOM, `cosign sign`, `cosign attest`, then GitHub's provenance attestation |
| `deploy` | 5–6 | `environment: production` pauses for a human. `cosign verify` checks the exact workflow identity, `gh attestation verify` checks provenance, then OIDC login and deploy by digest |
| `dast` | 7 Verify | ZAP baseline against `STAGING_URL`; the report is kept |

**GitHub-only, worth saying on camera:** the deploy job can verify that the image was signed by *this workflow file, on main*. A stolen registry password can't fake that.

## GitLab CI/CD

GitLab's difference is who controls the pipeline. On GitHub the workflow author owns every job. On GitLab Ultimate, a separate security policy project can add jobs and approvals that developers can't remove. Full files: [Full config: GitLab](config-gitlab.md)

### Set it up

1. **Add the app files.** Put `.gitlab-ci.yml`, `ci/source.yml` and `ci/classic.yml` in the project. Put the Java app in `app-classic/`.
2. **Pin the images.** Add `@sha256:<digest>` after every image tag in `variables:`.
3. **Protect the branch and environments.** Protect `main`. Under Settings → CI/CD, set *Pipelines must succeed*. Create protected environments `production` and `staging`. Allow only the release group to deploy, and add an approval rule (Premium).
4. **Add the variable.** Create the CI/CD variable `STAGING_URL`. The registry login uses GitLab's built-in `CI_REGISTRY_*` variables, so nothing else is stored.
5. **Create the policy project (Ultimate).** Create `security/devsecops-policies` with `policy.yml` and `enforced-security.yml`, and tag it `v1.0.0`. Link it under Group → Secure → Policies.
6. **Use GitLab.com for keyless signing.** Public Sigstore trusts GitLab.com tokens only. Self-managed GitLab needs its own Sigstore stack or a KMS key (see the Jenkins approach).
7. **Trust GitLab in your cloud.** Set up OIDC for the issuer `https://gitlab.com` (see *Cloud login*).
8. **First run.** Open a merge request. The security widget and test summary fill in, with the `policy:gitleaks` job running first. Merge it, and the pipeline builds, signs, then waits at the manual `classic:deploy`.

### Walk through the files

| File / job | Stage | What to point at |
| --- | --- | --- |
| `workflow:` | 1 Pre-flight | One pipeline per change: MR pipelines win over branch pipelines, and `auto_cancel` stops stale ones |
| `variables:` | 1 Pre-flight | Every scanner image pinned in one place |
| `secrets:gitleaks` | 2 Source | `entrypoint: [""]` resets the image's entrypoint. Without it the job fails before it scans anything |
| `sast:semgrep` | 2 Source | Pinned rulesets, never `--config auto`. The output is a GitLab SAST report, so findings show in the MR widget |
| `sca:classic`, `iac:checkov` | 2 Source | Trivy fs and Checkov, both with failing exit codes |
| `classic:test` | 3 Test | JUnit report on the MR |
| `classic:build` | 4 Package | `needs:` lists every gate. The digest goes into a `dotenv` artifact as `CLASSIC_REF` |
| `classic:sign` | 4 Package | `id_tokens: SIGSTORE_ID_TOKEN` gives keyless signing without a stored key |
| `classic:deploy` | 5–6 | `when: manual` + `allow_failure: false` makes the pipeline wait for a person. `resource_group` allows one deploy at a time. `cosign verify` checks the project and branch identity |
| `classic:dast` | 7 Verify | ZAP baseline, report kept |
| `policy.yml` | All | Injected gitleaks job, security approval on new Critical/High, and built-in scanners on every MR |

**GitLab-only, worth saying on camera:** delete the gitleaks job from `.gitlab-ci.yml` and push. The policy's `policy:gitleaks` job still runs, because it doesn't live in the developer's file.

## Azure DevOps

In Azure DevOps the security controls live outside the developer's file. The app pipeline only *extends* a template owned by the security team. The approval gates are checks configured on the environment and service connections, in the UI, where pipeline authors can't edit them. Full files: [Full config: Azure DevOps](config-azure-devops.md)

### Set it up

1. **Create the templates repo.** Create `Security/pipeline-templates`, commit `templates/secure-pipeline.yml` and tag it `v1.0.0`. Only the security team gets Contribute rights.
2. **Add the app pipeline.** Commit `azure-pipelines-classic.yml` and the `azure-devops/notation/` folder in the app repo. Create the pipeline from that file under Pipelines → New pipeline.
3. **Make it a PR gate.** Azure Repos ignores `pr:`. Instead, go to Repos → Branches → `main` → Branch policies and add this pipeline as **Build validation**.
4. **Create the service connections,** all with workload identity federation. `acr-wif` for the registry, `akv-signing` for Key Vault signing, `azure-wif-prod` for deploy. Add an AWS Toolkit connection with **use OIDC** if deploying to EKS.
5. **Set up signing.** Create a certificate in Key Vault (subject `CN=devsecops-signing,O=Contoso,C=CA`). Set the `NOTATION_KEY_ID` variable to its key ID, and put the CA certificate in `notation/truststore/x509/ca/devsecops/`.
6. **Create the environment and its checks.** Create `production`, then go to Approvals and checks. Add **Approvals** (release group, approver can't be the requester), **Branch control** (`refs/heads/main`) and **Required template** (`templates/secure-pipeline.yml@Security/pipeline-templates`, ref `refs/tags/v1.0.0`). Add **Exclusive lock**, and optionally Business hours. Put the Required template check on the service connections too.
7. **Turn on Advanced Security.** Enable GitHub Advanced Security for Azure DevOps (Secret Protection and Code Security) on the repo. Then go to Organization settings and limit Marketplace tasks, restrict job authorization scope to the current project, and protect repository access in YAML pipelines.
8. **First run.** Open a PR and the Source and Test stages run as the build validation. Merge it, and the pipeline packages, signs, then waits on the environment's checks.

### Walk through the files

| File / part | Stage | What to point at |
| --- | --- | --- |
| `azure-pipelines-classic.yml` | 1 Pre-flight | No stages at all. The `extends:` template is pinned to `refs/tags/v1.0.0`; the app gives parameters and one Maven task |
| template `variables:` | 1 Pre-flight | Scanner images are set in the template, so a run can't swap them at queue time |
| `Source` stage | 2 Source | The same four open-source scanners run in containers. Their SARIF is published to Advanced Security and to `CodeAnalysisLogs` for Defender for Cloud |
| `buildSteps` filter | 3 Test | The template rejects `script:`, `bash:` and `pwsh:` steps at compile time, so the app can't inject `curl \| sh` |
| `Package` stage | 4 Package | Build and push with the `acr-wif` connection, capture the digest, Trivy, SBOM. `Notation@0` signs with the Key Vault key; ORAS attaches and signs the SBOM |
| `Deploy` stage | 5–6 | `environment: production` triggers the checks. `Notation@0 verify` with `trustpolicy.json`, then deploy through the `azure-wif-prod` identity |
| `Verify` stage | 7 Verify | ZAP baseline, report published |

**Azure DevOps-only, worth saying on camera:** remove `extends:` from the app pipeline and write your own deploy stage. The Required template check on `production` stops the run before it can deploy.

## Jenkins

Jenkins gives you total control and works air-gapped. The price is that you own every security control yourself: the controller, its plugins, the agents and even the identity provider. On the other three platforms, the vendor runs the control plane. Full files: [Full config: Jenkins](config-jenkins.md)

### Set it up

1. **Configure the controller as code.** Apply `casc/jenkins.yaml` with the Configuration as Code plugin. Install `plugins.txt`, then freeze the tested versions. Keep `oidc-provider` patched (CVE-2025-47884).
2. **Publish the shared library.** Create `security/jenkins-devsecops-lib` with the five `vars/` steps and tag it `v1.4.0`. JCasC loads it with `allowVersionOverride: false`.
3. **Connect Kubernetes agents.** Add a Kubernetes cloud, and commit `jenkins/pod-templates/devsecops.yaml` in the app repo. Build your own pinned `cloud-cli` image with the aws, az, gcloud and oci CLIs plus kubectl.
4. **Create the job.** Make it a Multibranch Pipeline on the app repo, with script path `Jenkinsfile`. Under the branch source, set fork PR trust to *users with write permission*, so a fork's Jenkinsfile changes aren't executed.
5. **Set up the OIDC issuer.** Under Manage Jenkins → Security → OpenID Connect, confirm the Jenkins URL. The issuer is `https://<jenkins>/oidc`. Add a claim template so `sub` names the folder, job and branch. Create the credentials `oidc-aws`, `oidc-azure`, `oidc-gcp` and `oidc-oci`.
6. **Set up signing.** Create a KMS signing key (`alias/devsecops-signing` on AWS). Allow the Jenkins role to call `kms:Sign` and `kms:GetPublicKey` on it.
7. **Lock down approvals.** Use folder RBAC so only `release-approvers` can submit the production input. Create the lockable resource `production` and the global variable `STAGING_URL`.
8. **First run.** Open a PR and the scans and tests run in one pod, with a "Security findings" report. Merge it, and the build packages, signs, then waits at *Deploy the signed image to production?*

### Walk through the files

| File / stage | Stage | What to point at |
| --- | --- | --- |
| `@Library('devsecops-lib@v1.4.0')` | 1 Pre-flight | The security steps are pinned, and JCasC refuses any other version |
| `options` | 1 Pre-flight | `disableConcurrentBuilds(abortPrevious: true)` gives one build per branch |
| pod template | 1 Pre-flight | Each scanner is its own pinned container; no service account token; non-root; rootless BuildKit instead of a Docker socket |
| `Source` (parallel) | 2 Source | Four library calls. `recordIssues` turns every SARIF file into one *Security findings* report |
| `Test` | 3 Test | `mvn verify` and the `junit` step |
| `Package` | 4 Package | Short-lived ECR login, BuildKit push, digest read from `metadata.json`, Trivy and SBOM, `cosign sign --key awskms://...`, fingerprinted SBOM |
| `Release gate` | 5 Release | `input` with `submitter`, a four-hour timeout, and `milestone` so an older build can't sneak past later. No agent pod waits |
| `Deploy` | 5–6 | `lock('production')`, `cosign verify` with the KMS key, then OIDC login through `dsoCloud` and deploy by digest |
| `DAST` | 7 Verify | ZAP baseline, report archived |

**Jenkins-only, worth saying on camera:** change the first line to `@Library('devsecops-lib@main')`. Jenkins refuses to load it, because the controller only allows the reviewed tag.

## The AI lane: what changes for a model-powered app

The AI pipeline keeps all 15 classic controls and adds 11 more, because a model app ships things a scanner for code can't see: training data, model weights, prompts and tool permissions. The stages don't change. The AI jobs slot into stages 2, 3, 4, 5 and 7.

| Stage | AI controls | What runs (same on all four) | Where the platforms differ |
| --- | --- | --- | --- |
| 2 Source | AI-01 data · AI-02 model scan · AI-03 model signature | Data validation tests, `modelscan` (reads the weight files without loading them), `model_signing verify` | GitHub and GitLab.com verify keylessly with Sigstore. Azure DevOps and Jenkins verify against a public key (Key Vault or the shared library) |
| 3 Test | AI-05 eval · AI-06 red team · AI-07 agent · AI-08 RAG · AI-09 guardrails | promptfoo eval and PR red team, pytest suites for tool allowlists, poisoned documents and known bypass prompts | GitHub calls GitHub Models with the job token (no key). GitLab gets the key from Secrets Manager. Azure DevOps adds the Foundry AI Red Teaming Agent. Jenkins runs the model on a local GPU pod |
| 4 Package | AI-04 AIBOM | A CycloneDX ML-BOM listing the model, its hashes, datasets and the image digest, signed with the image | GitHub stores it as an attestation. GitLab links it in the Model Registry. Azure DevOps attaches it as an OCI referrer. Jenkins fingerprints it |
| 5 Release gate | AI-10 governance | One approval covers code and AI risk. The AI risk owner is a required approver, and the evidence is shown to them | `production-ai` environment on GitHub, GitLab and Azure DevOps; `submitter 'ai-risk-owners'` on Jenkins |
| 7 Verify | nightly | The full garak and promptfoo red team runs nightly against staging, off the merge path | Each platform uses its own scheduler |
| 8 Operate | AI-11 | Runtime traces of tool calls, drift and abuse (outside CI) | — |

The controls map to the OWASP Top 10 for Agentic Applications (2026). AI-06 and AI-09 cover goal hijack (ASI01). AI-07 covers tool misuse, identity and privilege abuse, unexpected code execution, inter-agent communication, cascading failures and human-agent trust (ASI02, ASI03, ASI05, ASI07, ASI08, ASI09). AI-08 covers memory and context poisoning (ASI06). Model signing and the AIBOM cover the agentic supply chain (ASI04).

The AI pipeline files are in the package next to the classic ones: `devsecops-ai.yml` (GitHub), `ci/ai.yml` (GitLab), `azure-pipelines-ai.yml` with `aiLane: true` (Azure DevOps) and `Jenkinsfile.ai` with the GPU pod (Jenkins). Each has a nightly red-team file too.

## Cloud login: AWS, Azure, GCP and OCI without stored keys

Every platform can hand the deploy job a short-lived signed token (a JWT) that says which pipeline and branch it is. Each cloud is told once to trust that issuer for one exact subject, and swaps the JWT for credentials that expire in about an hour. Do this once per cloud, and the same login block works on all four platforms.

### Step 1: get the JWT on your platform

| Platform | Issuer the cloud trusts | Subject to pin | How the job gets `$JWT` |
| --- | --- | --- | --- |
| GitHub Actions | `https://token.actions.githubusercontent.com` | `repo:ORG/REPO:environment:production` | `permissions: id-token: write`, then `curl -sSf -H "Authorization: bearer $ACTIONS_ID_TOKEN_REQUEST_TOKEN" "$ACTIONS_ID_TOKEN_REQUEST_URL&audience=<aud>" \| jq -r .value` |
| GitLab CI/CD | `https://gitlab.com` | `project_path:GROUP/PROJECT:ref_type:branch:ref:main` | `id_tokens: CLOUD_ID_TOKEN: aud: <aud>`, then `JWT="$CLOUD_ID_TOKEN"` |
| Azure DevOps | Shown on the service connection page | Shown on the service connection page | `AzureCLI@2` with `addSpnToEnvironment: true`, then `JWT="$idToken"` |
| Jenkins | `https://<jenkins>/oidc` | Your claim template, e.g. folder/job/branch | `withCredentials([file(credentialsId: 'oidc-<cloud>', variable: 'TOKEN_FILE')])`, then `JWT=$(cat "$TOKEN_FILE")` |

The audience (`<aud>`) is set per cloud: `sts.amazonaws.com` for AWS, `api://AzureADTokenExchange` for Azure, the full workload identity provider name for GCP, and the value on the OCI trust.

### Step 2: swap it for cloud credentials

**AWS → EKS.** One-time setup: create an IAM OIDC identity provider for the issuer, and a role whose trust policy checks the audience and pins the subject.

```json
{
  "Effect": "Allow",
  "Principal": { "Federated": "arn:aws:iam::123456789012:oidc-provider/token.actions.githubusercontent.com" },
  "Action": "sts:AssumeRoleWithWebIdentity",
  "Condition": {
    "StringEquals": {
      "token.actions.githubusercontent.com:aud": "sts.amazonaws.com",
      "token.actions.githubusercontent.com:sub": "repo:ORG/REPO:environment:production"
    }
  }
}
```

```bash
# The AWS CLI calls AssumeRoleWithWebIdentity itself when these are set
echo "$JWT" > "$RUNNER_TEMP/aws.jwt"   # any temp dir outside the repo
export AWS_WEB_IDENTITY_TOKEN_FILE="$RUNNER_TEMP/aws.jwt"
export AWS_ROLE_ARN=arn:aws:iam::123456789012:role/devsecops-deploy
export AWS_ROLE_SESSION_NAME="ci-$(date +%s)"
aws eks update-kubeconfig --name prod --region ca-central-1
kubectl -n app set image deployment/classic app="$REF"
```

The role also needs an EKS access entry, so it can only update the `app` namespace.

**Azure → AKS.** One-time setup: on an app registration or user-assigned managed identity, add a *federated credential* with the issuer and subject. Grant it only the AKS role it needs.

```bash
az login --service-principal -u "$AZURE_CLIENT_ID" -t "$AZURE_TENANT_ID" \
  --federated-token "$JWT" --output none
az aks get-credentials -g rg-app -n aks-prod --overwrite-existing
kubelogin convert-kubeconfig -l azurecli      # Entra ID-enabled clusters
kubectl -n app set image deployment/classic app="$REF"
```

**GCP → GKE.** One-time setup: create a workload identity pool with an OIDC provider for the issuer. Map `google.subject=assertion.sub` and add an attribute condition that pins the repo or project. Then grant `roles/iam.workloadIdentityUser` on the deploy service account to that principal.

```bash
echo "$JWT" > /tmp/gcp.jwt
cat > /tmp/gcp-creds.json <<EOF
{
  "type": "external_account",
  "audience": "//iam.googleapis.com/projects/$PROJECT_NUMBER/locations/global/workloadIdentityPools/ci-pool/providers/ci-provider",
  "subject_token_type": "urn:ietf:params:oauth:token-type:jwt",
  "token_url": "https://sts.googleapis.com/v1/token",
  "service_account_impersonation_url": "https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/deploy@$PROJECT_ID.iam.gserviceaccount.com:generateAccessToken",
  "credential_source": { "file": "/tmp/gcp.jwt", "format": { "type": "text" } }
}
EOF
gcloud auth login --brief --cred-file=/tmp/gcp-creds.json
gcloud container clusters get-credentials prod --region northamerica-northeast1 --project "$PROJECT_ID"
kubectl -n app set image deployment/classic app="$REF"
```

**OCI → OKE.** One-time setup: in an OCI identity domain, create a confidential app for token exchange and an *Identity Propagation Trust* (type `JWT`, `issuer` = your platform's issuer, `publicKeyEndpoint` = its JWKS URL). Map the subject to a service user with an impersonation rule, and give that user's group an IAM policy for the OKE cluster. The job then trades the JWT for a short-lived OCI session token (UPST) bound to a key pair it creates on the spot ([Oracle docs](https://docs.oracle.com/en-us/iaas/Content/Identity/api-getstarted/json_web_token_exchange.htm)).

```bash
mkdir -p ~/.oci && cd ~/.oci
openssl genrsa -out key.pem 2048 && chmod 600 key.pem
PUB=$(openssl rsa -in key.pem -pubout 2>/dev/null | sed '1d;$d' | tr -d '\n')
curl -sSf "https://$OCI_DOMAIN/oauth2/v1/token" \
  -u "$OCI_EXCHANGE_CLIENT_ID:$OCI_EXCHANGE_CLIENT_SECRET" \
  --data-urlencode 'grant_type=urn:ietf:params:oauth:grant-type:token-exchange' \
  --data-urlencode 'requested_token_type=urn:oci:token-type:oci-upst' \
  --data-urlencode "public_key=$PUB" \
  --data-urlencode "subject_token=$JWT" \
  --data-urlencode 'subject_token_type=jwt' | jq -r .token > token
cat > config <<EOF
[DEFAULT]
tenancy=$OCI_TENANCY_OCID
region=ca-toronto-1
key_file=$HOME/.oci/key.pem
fingerprint=$(openssl rsa -in key.pem -pubout -outform DER 2>/dev/null | openssl md5 -c | awk '{print $2}')
security_token_file=$HOME/.oci/token
EOF
export OCI_CLI_AUTH=security_token
oci ce cluster create-kubeconfig --cluster-id "$OKE_CLUSTER_OCID" \
  --file ~/.kube/config --region ca-toronto-1 --token-version 2.0.0 --kube-endpoint PUBLIC_ENDPOINT
kubectl -n app set image deployment/classic app="$REF"
```

One honest gap: OCI's token exchange call authenticates with the confidential app's client ID and secret. That secret can only exchange tokens through this trust, not call OCI APIs. Store it as a protected CI secret and rotate it.

**GitHub shortcut.** On GitHub you can swap the shell above for the official login actions, pinned by SHA: `aws-actions/configure-aws-credentials` (`role-to-assume`), `azure/login` (`client-id`, `tenant-id`, `subscription-id`) and `google-github-actions/auth` (`workload_identity_provider`, `service_account`). OCI has no official login action, so use the shell block.

## Prove it works: break it on purpose

A gate you've never seen fail is a gate you can't trust. Each demo makes one bad change and shows which control stops it. Run each one on a throwaway branch.

| Demo | The bad change | Gate that fires | Where you see it |
| --- | --- | --- | --- |
| Leaked key | Add a canary AWS key, e.g. from canarytokens.org. Not AWS's `...EXAMPLE` sample key, which gitleaks ignores on purpose | DSO-02 gitleaks, at Source | GitHub Security tab · GitLab MR widget, plus the approval policy · Azure DevOps Advanced Security alerts and PR annotation · Jenkins *Security findings* |
| Vulnerable library | Downgrade a dependency to a version with a known High CVE | DSO-04 dependency review or Trivy fs | Same places; GitHub also comments on the PR |
| Open bucket | Add Terraform for a public storage bucket | DSO-05 Checkov or Trivy config | Same places |
| Bad base image | Use an old base image with fixable High CVEs | DSO-08 Trivy image scan, at Package | Package fails; nothing is signed |
| Swapped image | Push an unsigned image to the same repo and deploy its digest | DSO-11 `cosign verify` or `Notation verify` | Deploy job fails before `kubectl` runs |
| Self-approval | The author tries to approve their own release | DSO-12 | Blocked by *Prevent self-review*, GitLab approval settings, Azure DevOps approval settings or Jenkins folder RBAC |

Then one platform-only demo each, the strongest moment of each episode:

- **GitHub:** change one action from a SHA to `@v4`. The org pinning policy fails the run before any step executes.
- **GitLab:** delete the gitleaks job from `.gitlab-ci.yml`. The policy job still runs.
- **Azure DevOps:** remove `extends:`. The Required template check stops the deploy.
- **Jenkins:** request `@Library('devsecops-lib@main')`. The controller refuses it.

### Before you record

- [ ] Add `@sha256:` digests to every container image tag in all four configs.
- [ ] Replace the placeholder cloud login step with one block from *Cloud login*.
- [ ] Replace sample names: registry, account IDs, Key Vault certificate subject, Jenkins URL.
- [ ] Do one green run on each platform. So far the files have passed static checks only (actionlint, a GitLab job structure check, yamllint and npm-groovy-lint); they haven't run on live platforms.
- [ ] Run each break-it demo once off camera, so you know exactly what the failure screen looks like.

## Glossary

| Term | Plain meaning |
| --- | --- |
| AIBOM / ML-BOM | A bill of materials for an AI app: the model, its file hashes, datasets and licences, in CycloneDX format |
| Artifact attestation | A signed statement about a build output, such as how it was built. GitHub stores these with the repository |
| Checkov | Open-source scanner for misconfigured IaC, Dockerfiles and Kubernetes manifests |
| CodeQL | GitHub's code analysis engine; finds injectable and unsafe code patterns |
| Cosign | Sigstore's tool for signing and verifying container images |
| CycloneDX | An open standard format for SBOMs and AIBOMs |
| DAST | Dynamic application security testing: probing the running app from outside |
| Digest | The `sha256:...` fingerprint of an image. Unlike a tag, it can't be moved to different content |
| Environment | A named deploy target (production, staging) that carries approvals and rules |
| Extends template (Azure DevOps) | A pipeline template the app file must build on; the template owns the security stages |
| Fulcio | Sigstore's certificate authority; it issues short-lived signing certificates to trusted OIDC identities |
| gitleaks | Open-source scanner for secrets in Git history |
| IaC | Infrastructure as code: Terraform, Kubernetes YAML and similar files |
| JCasC | Jenkins Configuration as Code: the controller's settings kept in a reviewed YAML file |
| JWT | JSON Web Token: a signed token carrying claims such as issuer, subject and audience |
| Keyless signing | Signing with a certificate issued for minutes to the pipeline's OIDC identity, so there is no private key to store |
| KMS | Key Management Service: cloud-held keys that sign without ever leaving the service (AWS KMS, Azure Key Vault, Cloud KMS, OCI Vault) |
| Notation | The Notary Project's signing tool; Azure DevOps uses it with a Key Vault key |
| OIDC | OpenID Connect; here, the standard that lets a pipeline prove its identity to a cloud |
| ORAS | Tool for attaching files, like an SBOM, to an image in a registry as OCI referrers |
| Pipeline execution policy (GitLab) | Security-team jobs injected into every pipeline, which project YAML can't remove |
| Provenance (SLSA) | A record of who built an artifact, from which source and with which workflow |
| Required template check | An Azure DevOps check that rejects runs not built on the approved template |
| SARIF | Standard JSON format for scanner findings, read by the Security tab, Advanced Security and Warnings NG |
| SAST | Static application security testing: scanning source code without running it |
| SBOM | Software bill of materials: a list of every component in the image |
| SCA | Software composition analysis: checking third-party dependencies for known vulnerabilities |
| Semgrep | Open-source SAST tool with pinned rulesets |
| Shared library (Jenkins) | Reusable pipeline steps kept in their own repo and loaded by tag |
| Sigstore | Open-source signing service (Fulcio, Rekor, Cosign) |
| SHA pinning | Referencing an action by its full commit hash, which can't be retagged |
| Trivy | Open-source scanner for dependencies, images and config |
| UPST | OCI user principal session token: a short-lived OCI credential |
| Warnings NG | Jenkins plugin that renders SARIF findings with trends |
| Workload identity federation | A cloud trusting an outside issuer's tokens instead of using stored keys |
| ZAP | OWASP's open-source DAST scanner; the baseline scan is passive |
