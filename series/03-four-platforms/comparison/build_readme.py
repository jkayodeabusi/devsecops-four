#!/usr/bin/env python3
"""Build README.md from comparison.json plus the fixed sections below.
The same JSON drives the animation and the deck, so all three always agree."""
import json
import pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
D = json.loads((ROOT / "comparison" / "comparison.json").read_text())
P = D["platforms"]


def tier(cell):
    return f" *({cell['tier']})*" if cell.get("tier") else ""


def stage_table(stage):
    rows = ["| Platform | How it does it | What only this platform does |", "|---|---|---|"]
    for p in P:
        c = stage["p"][p["id"]]
        rows.append(f"| **{p['name']}** | {'; '.join(c['how'])} | {c['only']}{tier(c)} |")
    return "\n".join(rows)


def matrix():
    head = "| Stage | " + " | ".join(p["short"] for p in P) + " |"
    rows = [head, "|---|" + "---|" * len(P)]
    for s in D["stages"]:
        rows.append(f"| {s['n']} {s['name']} | " + " | ".join(s["p"][p["id"]]["only"] for p in P) + " |")
    return "\n".join(rows)


out = []
w = out.append
w("# DevSecOps on four CI/CD platforms: same 8 gates, four engines")
w("")
w("**By John Kayode-Abusi, cybersecurity practitioner (SecureTechWithJKA).**")
w("")
w("This comparison runs one DevSecOps model on GitHub Actions, GitLab CI/CD, Azure DevOps and Jenkins, "
  "with a classic pipeline (Java + Maven) and an AI-workload pipeline (Python agent + RAG) on each. "
  "The eight stages, control IDs and open-source scanners are the same everywhere, so each platform's "
  "own strengths and gaps stand out. Every pipeline marks those platform-only features in comments "
  "(`GITHUB-ONLY`, `GITLAB-ONLY`, `AZURE-DEVOPS-ONLY`, `JENKINS-ONLY`).")
w("")
w("The video uses a picture-in-picture layout: the comparison animation fills the main frame, and an inset "
  "shows either the stage tracker or the face cam.")
w("")
w("> This is a new, separate set of files. The Part 1 (GitHub) and Part 2 (GitLab) deliverables are unchanged; "
  "the `github/` and `gitlab/` folders here start from copies of them and add the platform-only features.")
w("")
w("## 1. The one-line difference")
w("")
w("| Platform | Who controls the pipeline | One-line takeaway |")
w("|---|---|---|")
w("| **GitHub Actions** | The workflow author, within org rulesets and policies | Strongest built-in supply-chain story: SHA pinning policy, keyless signing, artifact attestations |")
w("| **GitLab CI/CD** | The project, plus security policies it cannot remove | Security team can enforce jobs and approvals from a separate policy project (Ultimate) |")
w("| **Azure DevOps** | The security team's extends template, enforced by checks on resources | Gates live on environments and service connections, outside the YAML |")
w("| **Jenkins** | You: controller, plugins, library, identity provider | Total control and air-gap friendly, at the cost of owning every security control yourself |")
w("")
w("## 2. Platform-only features at a glance")
w("")
w(matrix())
w("")
w("## 3. Stage by stage (classic)")
w("")
for s in D["stages"]:
    w(f"### Stage {s['n']} · {s['name']} ({s['controls']})")
    w("")
    w(f"**Same on all four:** {s['same']}.")
    w("")
    w(stage_table(s))
    w("")
w("## 4. The AI lane on each platform")
w("")
w(f"**Same on all four:** {D['ai']['same']}. OWASP Top 10 for Agentic Applications 2026 mapping: "
  "AI-06/AI-09 → ASI01; AI-07 → ASI02, ASI03, ASI05, ASI07, ASI08, ASI09; AI-08 → ASI06; "
  "model signing and the AIBOM → ASI04.")
w("")
for s in D["ai"]["stages"]:
    w(f"### AI · Stage {s['n']} · {s['name']} ({s['controls']})")
    w("")
    w(f"{s['caption']}")
    w("")
    w(stage_table(s))
    w("")

w("""## 5. Signing: why the four platforms split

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
""")
(ROOT / "README.md").write_text("\n".join(out))
print("README.md written")
