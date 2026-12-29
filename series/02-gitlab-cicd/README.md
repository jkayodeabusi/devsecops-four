# DevSecOps on GitLab CI/CD — Classic and AI Pipelines

**Part 2 of the SecureTechWithJKA DevSecOps series, by John Kayode-Abusi (cybersecurity practitioner).**
Episode 2A builds a classic DevSecOps pipeline on GitLab CI/CD. Episode 2B adds an AI-workload lane to the same pipeline.
Both use the eight stages and control IDs from Part 1 (GitHub Actions), so viewers can compare platforms side by side.

The videos use a picture-in-picture layout: the pipeline animation fills the main frame, and an inset shows either the stage tracker or the face cam.

---

## 1. What is in this folder

| Path | What it is |
|---|---|
| `.gitlab-ci.yml` | Entry point: workflow rules, stages, pinned images, shared rule templates, checksum-verified cosign install |
| `ci/source.yml` | Stage 2 jobs shared by both apps: gitleaks, Semgrep, Trivy fs, Checkov |
| `ci/classic.yml` | Episode 2A: test, build, image scan, SBOM, sign, deploy, DAST for `app-classic/` |
| `ci/ai.yml` | Episode 2B: data, model scan, model verify, LLM eval, red team, AI suites, build, scan, AIBOM, sign, deploy for `app-ai/` |
| `ci/redteam-nightly.yml` | Scheduled garak and full promptfoo red team against staging |
| `scripts/build_aibom.py` | Builds the CycloneDX 1.6 AI bill of materials (standard library only) |
| `diagram/` | Hub diagram animation ("How DevSecOps Works"), 16:9, shared `geometry.json` and `palette.json` |
| `presentation/` | Animated code walkthrough (29 steps: 17 classic, 12 AI) built by `build_presentation.py` |
| `deck/` | `DevSecOps-on-GitLab-CICD.pptx` (17 slides, click animations), `build_deck.js`, `add_animations.py` |

---

## 2. The eight-stage model

| # | Stage | Classic control (DSO) | AI lane control (AI) | GitLab jobs |
|---|---|---|---|---|
| 1 | Pre-flight | DSO-01 pinned images, one pipeline per change, OIDC | — | `workflow:`, `variables:`, `id_tokens` |
| 2 | Source | DSO-02 secrets, DSO-03 SAST, DSO-04 SCA, DSO-05 IaC | AI-01 data, AI-02 model scan, AI-03 model signature | `secrets:gitleaks`, `sast:semgrep`, `sca:classic`, `sca:ai`, `iac:checkov`, `ai:data`, `ai:model-scan`, `ai:model-verify` |
| 3 | Test | DSO-06 unit tests | AI-05 eval, AI-06 red team, AI-07 agent, AI-08 RAG, AI-09 guardrails | `classic:test`, `ai:llm-eval`, `ai:redteam-pr`, `ai:pytest-suites` |
| 4 | Package | DSO-07 build, DSO-08 image scan, DSO-09 SBOM, DSO-10 sign | AI-04 AIBOM | `classic:build`, `classic:image-scan`, `classic:sbom`, `classic:sign`, `ai:build`, `ai:image-scan`, `ai:aibom`, `ai:sign` |
| 5 | Release gate | DSO-11 verify signature, DSO-12 human approval | AI-10 AI risk sign-off | protected environments `production`, `production-ai` |
| 6 | Deploy | DSO-13 OIDC to the cloud, deploy by digest | — | `classic:deploy`, `ai:deploy` |
| 7 | Verify | DSO-14 DAST | Nightly red team | `classic:dast`, `redteam:garak`, `redteam:promptfoo-full` |
| 8 | Operate | DSO-15 monitoring and alerting | AI-11 traces, tool calls, drift | runtime (outside CI) |

GitLab stages used: `source, test, package, deploy, verify`. The release gate is the manual job on a protected environment inside `deploy`.

---

## 3. The 12-step flow (hub diagram)

**Classic (Episode 2A)**
1. Developer opens a merge request.
2. The pipeline starts (workflow rules decide; a newer push cancels an older run).
3. Code scanners run: gitleaks, Semgrep, Trivy fs, Checkov.
4. Findings appear in the MR (JUnit test summary and SAST widget).
5. On the default branch, the image is built and pushed.
6. Trivy scans the image, the SBOM is written, and Cosign signs and attests.
7. The deploy job waits for a person from the release group.
8. Approved: the manual job runs on the protected `production` environment.
9. The job exchanges a GitLab `id_token` for short-lived cloud credentials (OIDC).
10. `cosign verify` checks the signature against this project's pipeline identity; the digest deploys.
11. The pipeline and MR show green.
12. Production is watched (DAST on staging, then monitoring).

**AI (Episode 2B)** follows the same shape: push code and model, AI lane starts, scan and verify the model, model gate, red team, tool misuse caught, AIBOM to the risk owner, one approval, deploy with its own identity, verified model runs, green plus evidence, nightly red team.

---

## 4. Every job

### 4.1 Pre-flight (`.gitlab-ci.yml`)
- **`workflow:rules`**: pipelines run for merge request events, the default branch and schedules. Branch pipelines are skipped when an MR is open, so a commit never runs twice.
- **`auto_cancel: on_new_commit: interruptible`** with `default: interruptible: true`: a newer push cancels the older pipeline. Deploy jobs set `interruptible: false`.
- **`default: retry`** only on runner and system failures, never on scan failures.
- **Pinned images** as variables (see §5). Add `@sha256:` digests before recording.
- **Rule templates** `.rules-classic`, `.rules-classic-main`, `.rules-ai`, `.rules-ai-main`, `.rules-any`. They use `changes:` so each lane runs only when its app changes, and `&no-schedule` keeps scans out of nightly runs.
- **`.cosign-install`**: downloads the Cosign binary for `COSIGN_VERSION` and checks its SHA-256 before use. Included files reuse it with `!reference [.cosign-install, script]`, because YAML anchors do not cross `include:` files.

### 4.2 Source (`ci/source.yml`)
| Job | Tool | Gate | Report |
|---|---|---|---|
| `secrets:gitleaks` | gitleaks 8.30.1 | Any leak in the MR's commit range (`CI_MERGE_REQUEST_DIFF_BASE_SHA..HEAD`, or `CI_COMMIT_BEFORE_SHA` on push); output redacted | `junit` |
| `sast:semgrep` | Semgrep 1.185.0, `p/default` + `p/owasp-top-ten` | Error-severity findings | `sast` (via `--gitlab-sast-output`) |
| `sca:classic` / `sca:ai` | Trivy 0.76.2 `fs` (shared `.sca-trivy` template) | Fixable High/Critical | `junit` (Trivy junit template) |
| `iac:checkov` | Checkov 3.4.5 | Any failed check not skipped inline | `sast` (`reports/results_gitlab_sast.json`) |

**The entrypoint trap:** these images set the tool as `ENTRYPOINT`. Without `entrypoint: [""]`, GitLab's shell script never runs and the job "passes" without scanning.
gitleaks also needs `GIT_DEPTH: 0` and `git config --global --add safe.directory "$CI_PROJECT_DIR"`.

### 4.3 Classic (`ci/classic.yml`)
| Job | What it does |
|---|---|
| `classic:test` | `mvn -B verify`; Surefire XML as a `junit` report |
| `classic:build` | Docker-in-Docker over TLS; pushes to the project registry; writes `CLASSIC_REF=<image>@sha256:...` to a `dotenv` report so later jobs use the digest, never a tag |
| `classic:image-scan` | Trivy image scan with `@/contrib/gitlab.tpl` → `container_scanning` report; fails on fixable High/Critical |
| `classic:sbom` | Trivy `--format cyclonedx` → `gl-sbom-classic.cdx.json` as a `cyclonedx` report |
| `classic:sign` | `id_tokens: SIGSTORE_ID_TOKEN (aud: sigstore)`; `cosign sign` and `cosign attest --type cyclonedx`; keyless, no key to store |
| `classic:deploy` | `when: manual`, `environment: production`, `resource_group: production`, `CLOUD_ID_TOKEN`; runs `cosign verify` with identity `${CI_PROJECT_URL}//.gitlab-ci.yml@refs/heads/${CI_DEFAULT_BRANCH}` and issuer `${CI_SERVER_URL}`, then deploys the digest |
| `classic:dast` | OWASP ZAP baseline against `STAGING_URL`; HTML report kept as an artifact |

### 4.4 AI (`ci/ai.yml`)
All Python jobs extend `.ai-python`, which installs with `pip install --require-hashes -r app-ai/requirements-ci.lock`.

| Job | Control | What it does |
|---|---|---|
| `ai:data` | AI-01 | `pytest app-ai/tests/data`: schema, label balance, PII |
| `ai:model-scan` | AI-02 | modelscan 0.8.8 on `app-ai/models`. Reads files without loading them. A 2026 proof of concept bypassed it, so it is one layer, not the gate. Needs Python < 3.13 |
| `ai:model-verify` | AI-03 | **The hard gate.** `model_signing verify sigstore app-ai/models/agent-model --signature ...agent-model.sig --identity <project pipeline identity> --identity_provider ${CI_SERVER_URL}` |
| `ai:llm-eval` | AI-05 | promptfoo 0.125.1 `eval` with `app-ai/promptfooconfig.yaml` |
| `ai:redteam-pr` | AI-06 | promptfoo red team, small PR set from `app-ai/redteam-pr.yaml` |
| `ai:pytest-suites` | AI-07..09 | `parallel:matrix` `SUITE: [agent_security, rag, guardrails]`; each reports `junit` |
| `ai:build` | — | dind build; `AI_REF` digest via `dotenv` |
| `ai:image-scan` | — | Trivy container scan plus CycloneDX SBOM |
| `ai:aibom` | AI-04 | `python scripts/build_aibom.py --app app-ai --output aibom.cdx.json` |
| `ai:sign` | AI-04 | Keyless sign plus two attestations: `cyclonedx` (SBOM) and `https://cyclonedx.org/ml-bom` (AIBOM) |
| `ai:deploy` | AI-10 | Manual on `production-ai`; writes an AI evidence markdown file; runs `cosign verify` and `cosign verify-attestation --type https://cyclonedx.org/ml-bom` before deploying |

OWASP Top 10 for Agentic Applications 2026 mapping: AI-06 and AI-09 → ASI01; AI-07 → ASI02, ASI03, ASI05, ASI07, ASI08, ASI09; AI-08 → ASI06; AIBOM and model signing → ASI04 (agentic supply chain).

### 4.5 Nightly (`ci/redteam-nightly.yml`)
- `.nightly`: runs only for `CI_PIPELINE_SOURCE == "schedule"` with `REDTEAM_NIGHTLY == "true"`, `environment: staging`, `timeout: 2h`.
- `redteam:garak`: garak 0.17.1 with `app-ai/redteam/garak-nightly.yaml`.
- `redteam:promptfoo-full`: full multi-turn red team from `app-ai/redteam-full.yaml`.
- Findings become issues; the nightly never blocks a merge request.

---

## 5. Pinned images and versions

| Variable | Image |
|---|---|
| `GITLEAKS_IMAGE` | `ghcr.io/gitleaks/gitleaks:v8.30.1` |
| `SEMGREP_IMAGE` | `semgrep/semgrep:1.185.0` |
| `CHECKOV_IMAGE` | `bridgecrew/checkov:3.4.5` |
| `TRIVY_IMAGE` | `aquasec/trivy:0.76.2` |
| `MAVEN_IMAGE` | `maven:3.9.9-eclipse-temurin-21` |
| `PYTHON_IMAGE` | `python:3.12-slim-bookworm` |
| `NODE_IMAGE` | `node:22-bookworm-slim` |
| `DOCKER_IMAGE` / `DIND_IMAGE` | `docker:27.5.1` / `docker:27.5.1-dind` |
| `ALPINE_IMAGE` | `alpine:3.21` |
| `ZAP_IMAGE` | `ghcr.io/zaproxy/zaproxy:stable` (pin a dated tag before use) |
| `COSIGN_VERSION` | `v3.1.4` |

**Add digests before recording.** In March 2026 the trivy-action tags were hijacked (CVE-2026-33634); a tag can be moved, a digest cannot.

```bash
# Resolve each tag to its digest, then write IMAGE: name:tag@sha256:...
for img in ghcr.io/gitleaks/gitleaks:v8.30.1 semgrep/semgrep:1.185.0 \
           bridgecrew/checkov:3.4.5 aquasec/trivy:0.76.2; do
  echo "$img@$(crane digest "$img")"     # or: docker buildx imagetools inspect "$img"
done
```

---

## 6. One-time project setup

1. **Protected environments** (Settings → CI/CD → Protected environments): `production` (release group), `production-ai` (release group plus the AI risk owner), `staging`.
2. **Protected CI/CD variables**: `TEST_MODEL_API_KEY` (protected, masked), `STAGING_URL`, `STAGING_MODEL_API_KEY` (scoped to `staging`). Fork MRs never receive protected variables.
3. **Pipeline schedule**: nightly on the default branch with variable `REDTEAM_NIGHTLY=true`.
4. **Git LFS** for `app-ai/models/`.
5. **Cloud OIDC trust** for `CLOUD_ID_TOKEN`: set its `aud` to what your cloud expects, then trust the GitLab issuer and restrict the subject to `project_path:<group>/<project>:ref_type:branch:ref:<default branch>`.
   - **AWS**: IAM OIDC identity provider plus a role for `sts:AssumeRoleWithWebIdentity` → EKS.
   - **Azure**: federated credential on an app registration or managed identity → AKS.
   - **GCP**: Workload Identity Federation pool and provider → GKE.
   - **OCI**: identity domain token exchange (OIDC trust) → OKE.
6. **Model signing**: the training pipeline must sign `app-ai/models/agent-model` with `model_signing sign sigstore`, running from this project's default-branch pipeline, so the identity matches what `ai:model-verify` checks.
7. **Protect the default branch** and require pipelines to succeed before merge.

**Tier notes:**
- The `junit`, `sast` and `dotenv` reports and protected environments work on every tier.
- Showing `container_scanning` and `cyclonedx` results in the MR and the dependency list needs **Ultimate**. The jobs still gate and keep their files on lower tiers.
- Deployment approval rules need **Premium**. On Free, the manual job on a protected environment is the gate.

---

## 7. Files the pipelines expect

```
app-classic/
  pom.xml, src/…                       # Maven project; Surefire writes target/surefire-reports/TEST-*.xml
  Dockerfile
app-ai/
  Dockerfile
  requirements-ci.lock                 # hash-pinned (pip-compile --generate-hashes)
  MODEL_CARD.md
  models/agent-model/ + agent-model.sig   # Git LFS
  tests/data/  tests/agent_security/  tests/rag/  tests/guardrails/
  promptfooconfig.yaml  redteam-pr.yaml  redteam-full.yaml
  redteam/garak-nightly.yaml
scripts/build_aibom.py
```

---

## 8. Break-it demos (on camera)

1. **Canary AWS key (2A, stage 2).** On a branch, add a canary `aws_access_key_id` to a config file and open an MR. `secrets:gitleaks` fails with `leaks found: 1`, and the finding appears in the MR test summary. Revert the commit, then rotate the key anyway.
2. **Old base image (2A, stage 4, optional).** Change the Dockerfile `FROM` to an old tag. `classic:image-scan` fails on fixable Critical findings.
3. **Unauthorized tool (2B, stage 3).** Add `send_email` to the agent's tools. `ai:pytest-suites [agent_security]` fails `test_only_allowlisted_tools`, and the change never reaches packaging.

The logs shown in the walkthrough and deck are simulated and labelled as such.

---

## 9. Gate-failure runbook

| Failing job | First check | Fix |
|---|---|---|
| `secrets:gitleaks` | MR test summary | Remove the secret from history, **rotate it**, then rerun. Use `.gitleaksignore` only for proven false positives |
| `sast:semgrep` | SAST widget | Fix the code; use a `nosemgrep` comment with a reason only after review |
| `sca:*` | JUnit list of CVEs | Upgrade to the fixed version, or record a time-boxed `.trivyignore` entry |
| `iac:checkov` | SAST widget | Fix the resource, or add an inline `checkov:skip=<ID>:<reason>` for review |
| `classic:image-scan` / `ai:image-scan` | `container_scanning` report | Rebase on a patched base image and rebuild |
| `*:sign` | Job log | Check `id_tokens` `aud: sigstore` and that the job runs on the default branch |
| `*:deploy` verify | `cosign verify` error | The image was not signed by this project's default-branch pipeline. Do not override; rebuild through the pipeline |
| `ai:model-verify` | Signature mismatch | Model not signed by the trusted pipeline, or weights changed. Treat it as a supply-chain incident |
| `ai:redteam-pr` / suites | JUnit failures | Fix the prompt, guardrail or tool allowlist; add the bypass as a regression test |
| Entrypoint trap | Job passes in seconds with no output | Add `entrypoint: [""]` |

---

## 10. Video assets

| Asset | Use |
|---|---|
| `diagram/index.html` | Hub diagram animation; toggle classic or AI; numbered dashed arrows, step checklist, face-cam slot |
| `presentation/index.html` | Code walkthrough; stage-tracker inset; break-it logs |
| `deck/DevSecOps-on-GitLab-CICD.pptx` | 17 slides with click animations; speaker notes carry the narration |

**Palette (Part 2):**

| Role | Hex |
|---|---|
| Background | `#E3E4E5` |
| Main text, dark slides, code panels | `#24262A` |
| Accent (kickers, once per slide) | `#B5121B` |
| Muted text on light | `#56595E` |
| Rules and borders | `#A9ABAF` |
| Light boxes | `#EDEEEF` |
| Text on dark | `#D5D7DA` |
| Muted text on dark | `#A9ACB0` |
| Highlighted code and AI lane | `#F28B82` |

Rebuild: `python3 build_presentation.py`; `cd deck && node build_deck.js && python3 add_animations.py DevSecOps-on-GitLab-CICD.pptx`.

---

## 11. Framework mapping

- **NIST SSDF (SP 800-218):** PO.3 (toolchain, pinned images), PS.1/PS.2 (protected branches, signing), PW.7/PW.8 (SAST, SCA, DAST), RV.1 (nightly red team, monitoring).
- **SLSA:** builds run on hosted CI, artifacts are signed with keyless provenance identity, and deploys are verified by digest.
- **OWASP Top 10 for Agentic Applications 2026:** see §4.4.
- **NIST AI RMF:** Map (AIBOM), Measure (eval, red team), Manage (one approval with the AI risk owner).

---

*Created by John Kayode-Abusi, SecureTechWithJKA. Next: Part 3, Azure DevOps.*
