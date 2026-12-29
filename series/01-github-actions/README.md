# DevSecOps on GitHub Actions: Classic and AI Pipelines

**Part 1 · SecureTechWithJKA**
Created by **John Kayode-Abusi**, Cybersecurity Engineering Practitioner.

This repository holds a complete DevSecOps pipeline for GitHub Actions in two forms:

- **Classic (Episode 1A):** a Java + Maven service shipped as a signed container image.
- **AI workload (Episode 1B):** a Python agent + RAG service that ships a model, prompts, guardrails and agent tools with its image.

Both pipelines run the same eight security stages. The AI pipeline adds an **AI lane** beside those stages; it is not a separate pipeline. Every control has an ID (`DSO` = core DevSecOps control, `AI` = AI-lane control; `DSO-01`…`DSO-15`, `AI-01`…`AI-11`) so the same model can be shown on GitLab CI, Azure DevOps, Jenkins and the cloud-native CI services later in the series.

---

## Contents

1. [Repository layout](#1-repository-layout)
2. [The stage model](#2-the-stage-model)
3. [How a run flows (the 12 steps)](#3-how-a-run-flows-the-12-steps)
4. [Workflow 1: `devsecops-classic.yml`](#4-workflow-1-devsecops-classicyml)
5. [Workflow 2: `devsecops-ai.yml`](#5-workflow-2-devsecops-aiyml)
6. [Workflow 3: `ai-redteam-nightly.yml`](#6-workflow-3-ai-redteam-nightlyyml)
7. [Dependabot and pinned versions](#7-dependabot-and-pinned-versions)
8. [The AIBOM script](#8-the-aibom-script)
9. [One-time repository setup](#9-one-time-repository-setup)
10. [Files the workflows expect in the app folders](#10-files-the-workflows-expect-in-the-app-folders)
11. [Running the "break it" demos](#11-running-the-break-it-demos)
12. [When a gate fails](#12-when-a-gate-fails)
13. [Presentation and animation assets](#13-presentation-and-animation-assets)
14. [Framework mapping](#14-framework-mapping)
15. [References](#15-references)

---

## 1. Repository layout

```text
.
├── .github/
│   ├── dependabot.yml                  # keeps action SHAs and dependencies current
│   └── workflows/
│       ├── devsecops-classic.yml       # Episode 1A: classic pipeline
│       ├── devsecops-ai.yml            # Episode 1B: same pipeline + AI lane
│       └── ai-redteam-nightly.yml      # nightly deep red team against staging
├── scripts/
│   └── build_aibom.py                  # AI-04: CycloneDX AI bill of materials
├── app-classic/                        # Java + Maven service (you provide; see section 10)
├── app-ai/                             # Python agent + RAG service (you provide; see section 10)
├── presentation/                       # animated walkthrough of the workflow code
├── diagram/                            # animated "How DevSecOps Works" hub diagram
└── deck/                               # PowerPoint build scripts
```

## 2. The stage model

Every pipeline in the series uses these eight stages, in this order. Each stage is a **gate**: if its check fails, the change stops there.

| # | Stage | Core controls | AI lane controls |
|---|---|---|---|
| 1 | Pre-flight | DSO-01: actions pinned by SHA, least-privilege token, OIDC | – |
| 2 | Source | DSO-02 secrets · DSO-03 SAST · DSO-04 SCA · DSO-05 IaC | AI-01 data · AI-02 model scan · AI-03 model signature |
| 3 | Test | DSO-06 unit + integration tests | AI-05 eval · AI-06 red team · AI-07 agent · AI-08 RAG · AI-09 guardrails |
| 4 | Package | DSO-07 build · DSO-08 image scan · DSO-09 SBOM · DSO-10 sign + attest | AI-04 AIBOM |
| 5 | Release gate | DSO-11 signature verify · DSO-12 one human approval | AI-10 AI governance evidence, in the same approval |
| 6 | Deploy | DSO-13 OIDC login, deploy by digest | – |
| 7 | Verify | DSO-14 DAST against staging | nightly garak + promptfoo sweep |
| 8 | Operate | DSO-15 runtime monitoring (outside CI) | AI-11 traces, tool calls, drift (outside CI) |

## 3. How a run flows (the 12 steps)

This is the sequence shown in the "How DevSecOps Works" animation and on slides 2 and 11 of the deck.

| Step | Classic pipeline | AI workload |
|---|---|---|
| 1 | A developer pushes code or opens a pull request | Code, model weights and prompts are pushed together |
| 2 | The push or PR starts the workflow | The same pipeline starts, with the AI lane |
| 3 | Scan for secrets, code flaws, risky dependencies, IaC issues | Scan model files; verify the model's signature |
| 4 | Any High finding fails the gate | Unsigned or unsafe model stops the run |
| 5 | Clean code is built into an image | Red-team the AI: injection, jailbreaks, tool misuse |
| 6 | Image is scanned, gets an SBOM, is signed | A non-allowlisted tool call fails the test |
| 7 | Release pauses for one human approval | The AIBOM goes to the AI risk owner |
| 8 | Approved, with a record of who approved | One approval covers code and AI risk |
| 9 | Deploy with OIDC; no stored cloud keys | Deploy; the agent runs on its own identity |
| 10 | The cluster accepts only the signed image | Only the verified model and image run |
| 11 | Green check on the pull request | Green check, with AI evidence attached |
| 12 | Monitoring watches production | A nightly red team keeps probing staging |

---

## 4. Workflow 1: `devsecops-classic.yml`

**Triggers:** pull requests to `main` and pushes to `main`, only when `app-classic/**`, `deploy/**` or the workflow file changes.
**Default token:** `contents: read`. Each job asks for exactly the extra permission it needs.
**Concurrency:** one run per branch; a newer push cancels an older run.

| Job | Control | Runs on | What it does | Gate |
|---|---|---|---|---|
| `secrets` | DSO-02 | PR + push | Downloads gitleaks 8.30.1, **verifies its SHA-256** against the release checksum file, scans only the commits in this change (`base..head`), redacts secrets from the log, uploads SARIF to the Security tab | Any finding → exit 1 |
| `sast` | DSO-03 | PR + push | CodeQL **v4** for `java-kotlin`, `build-mode: none`, `security-extended` queries | Make CodeQL a required check; alerts at High block merge |
| `sca` | DSO-04 | PR only | `dependency-review-action` blocks a PR that **adds** a High/Critical vulnerability or an AGPL-3.0 / GPL-3.0 dependency, and comments on failure | `fail-on-severity: high` |
| `iac` | DSO-05 | PR + push | Trivy `config` scan of Dockerfile, Kubernetes manifests and Terraform, scanner version pinned to v0.76.2, SARIF uploaded | `exit-code: 1` on High/Critical |
| `test` | DSO-06 | PR + push | JDK 21 (Temurin) with Maven cache; `mvn verify` runs unit + integration tests once; JUnit reports kept as an artifact | Any test failure |
| `package` | DSO-07…10 | push to `main` only, after `secrets`, `sast`, `iac`, `test` | Builds the image, pushes to GHCR, **captures the digest**; Trivy scans that digest (`ignore-unfixed`); Syft writes a CycloneDX SBOM; Cosign signs **keylessly** and attaches the SBOM as a signed attestation | Fixable High/Critical in the image |
| `deploy` | DSO-11…13 | after `package` | Waits on the `production` environment's required reviewers; `cosign verify` refuses any image not signed by this workflow on `main`; logs in to the cloud with OIDC; deploys the **digest** | Approval + signature |
| `dast` | DSO-14 | after `deploy` | OWASP ZAP baseline (passive) scan of `vars.STAGING_URL`; report kept as an artifact | Rules configured as FAIL |

Why each detail matters:

- **Pinned by full commit SHA.** In March 2026 attackers force-pushed 75 of 76 `aquasecurity/trivy-action` tags to a credential stealer. A tag can be moved; a commit SHA cannot.
- **`persist-credentials: false`** on every checkout, so the token is not left in `.git/config` for later steps.
- **Digest, not tag.** From the push onward, every step refers to `IMAGE@sha256:…`, so the image scanned, signed and deployed is provably the same one.
- **Keyless signing.** `id-token: write` lets Sigstore issue a short-lived certificate tied to this workflow's identity, so there is no private key to store or leak.

## 5. Workflow 2: `devsecops-ai.yml`

Same triggers, permissions and concurrency as the classic workflow, scoped to `app-ai/**`. Python is pinned to **3.12** because modelscan 0.8.8 does not support 3.13.

### Core lane (same controls, Python flavour)

| Job | Control | Notes |
|---|---|---|
| `secrets` | DSO-02 | gitleaks with checksum verification. AI repos often leak keys in notebooks, `.env` files and prompt templates; gitleaks scans every file type in the range |
| `sast` | DSO-03 | CodeQL v4 for `python` |
| `sca` | DSO-04 | Dependency review (PR only); catches vulnerable `torch`, `transformers`, `langchain` and similar |

### AI lane

| Job | Control | What it does | Gate |
|---|---|---|---|
| `ai-source` | AI-01 | `pytest app-ai/tests/data`: schema, label balance and PII checks on datasets | Any failed check |
| | AI-02 | `modelscan -p app-ai/models`: reads model files **without loading them** to find unsafe deserialization | Exit 1 on unsafe operator |
| | AI-03 | `model_signing verify sigstore`: every weight file must match a signature made by `train-model.yml` on `main` | **The hard gate** |
| `ai-behaviour` (matrix, `fail-fast: false`) | AI-05 `llm-eval` | `promptfoo eval` (answers stay correct and grounded) | Non-zero exit |
| | AI-06 `redteam-pr` | `promptfoo redteam run` with a small, cheap set: injection, jailbreak, leakage, excessive agency | Non-zero exit |
| | AI-07 `agent-security` | pytest: tool allowlist, scoped identity, sandboxed code execution, signed agent-to-agent messages, runaway-loop limits, human approval for high-impact actions | Any failure |
| | AI-08 `rag-security` | pytest: poisoned documents are not acted on; no cross-tenant retrieval | Any failure |
| | AI-09 `guardrails` | pytest: known bypass prompts stay blocked | Any failure |
| `package` | DSO-07…10 + AI-04 | Build, push, Trivy image scan, Syft SBOM, **AIBOM** (`scripts/build_aibom.py`), Cosign sign, attest both BOMs | Same as classic |
| `deploy` | DSO-11…13 + AI-10 | Writes the AI evidence to the run summary for the approver; waits on `production-ai`; verifies the signature **and** that the AIBOM attestation exists; deploys by digest | Approval + signature + AIBOM |

Notes:

- **Model scanning is one layer only.** A 2026 proof of concept produced a pickle file that modelscan 0.8.8 reported as clean but that ran a command when loaded. Treat signature verification (AI-03) as the gate, and prefer `safetensors` weights.
- **Fork PRs get no secrets.** The behaviour suites need `TEST_MODEL_API_KEY`, so they run on branches inside this repository.
- **Thresholds live in files**, not in the workflow: `promptfooconfig.yaml`, `redteam-pr.yaml` and the pytest suites.

## 6. Workflow 3: `ai-redteam-nightly.yml`

| Item | Value |
|---|---|
| Schedule | `17 6 * * *` (06:17 UTC daily), plus manual `workflow_dispatch` |
| Environment | `staging` (scoped secret `STAGING_MODEL_API_KEY`) |
| `garak` job | garak 0.17.1, configured by `app-ai/redteam/garak-nightly.yaml`; report uploaded |
| `promptfoo-full` job | full red team, multi-turn strategies included, configured by `app-ai/redteam-full.yaml` |
| Spend cap | `timeout-minutes: 120` per job |
| Outcome | Findings are triaged as issues (Runbook RB-1); they never block a pull request |

The PR pipeline stays fast and cheap; the broad, slow sweep runs here.

## 7. Dependabot and pinned versions

`.github/dependabot.yml` checks weekly for updates to GitHub Actions (grouped into one PR), Maven (`app-classic`), pip (`app-ai`), and both Dockerfiles. For actions it updates the SHA **and** the `# vX.Y.Z` comment beside it.

Versions pinned on 16 November 2026:

| Tool | Release | Commit SHA |
|---|---|---|
| actions/checkout | v7.0.1 | `3d3c42e5aac5ba805825da76410c181273ba90b1` |
| actions/setup-java | v6.3.0 | `d1374f8ac74474200d16ef8ecee22c7ae7a51880` |
| actions/setup-python | v7.1.0 | `6d4fd22b20465ccc0f7354476588e8df7c9ca0e0` |
| actions/setup-node | v7.1.0 | `949feb2413d6458794dcd2491c4babbbce0c15c1` |
| actions/upload-artifact | v7.0.2 | `cf430e030ddbb5b0abf93d22962f4752f3646cd9` |
| actions/dependency-review-action | v5.0.0 | `a1d282b36b6f3519aa1f3fc636f609c47dddb294` |
| github/codeql-action | v4.39.3 | `33d7b85da1a04171e211befe2c739303b9a4c066` |
| aquasecurity/trivy-action | v0.36.0 | `ed142fd0673e97e23eac54620cfb913e5ce36c25` |
| anchore/sbom-action | v0.24.3 | `66cbf4bc1f1c0d2edc94016e65bc221b6bb0ad6c` |
| sigstore/cosign-installer | v4.1.3 | `756fe2d284c7292c4e9b62c8a28f1e5629c59532` |
| Trivy (scanner) | v0.76.2 | set via `version:` input |
| gitleaks | 8.30.1 | checksum-verified download |
| promptfoo | 0.125.1 | `npx promptfoo@0.125.1` |
| garak | 0.17.1 | `pip install garak==0.17.1` |
| modelscan / model-signing | 0.8.8 / 1.1.1 | pinned in `requirements-ci.lock` |

Before relying on a pin, confirm its SHA once on the project's release page. The OWASP ZAP image (`ghcr.io/zaproxy/zaproxy:stable`) still needs pinning by digest:

```bash
docker buildx imagetools inspect ghcr.io/zaproxy/zaproxy:stable --format '{{json .Manifest.Digest}}'
```

## 8. The AIBOM script

`scripts/build_aibom.py` writes a CycloneDX 1.6 bill of materials for the AI parts of `app-ai`. It uses the Python standard library only, so it runs before any dependency is installed.

| Source in `app-ai/` | Becomes |
|---|---|
| each folder in `models/` | a `machine-learning-model` component, with a SHA-256 for every `.safetensors`, `.bin`, `.gguf` or `.onnx` file |
| `data/*.csv`, `*.jsonl`, `*.parquet` | `data` components with SHA-256 |
| everything in `prompts/` and `guardrails/` | `file` components with SHA-256 |
| `tools.yaml` (`- name:` / `endpoint:` entries) | `services` (agent tools and MCP servers) |

```bash
python scripts/build_aibom.py --app app-ai --output aibom.cdx.json
```

## 9. One-time repository setup

1. **Code security:** enable Dependabot alerts, secret scanning with push protection, and code scanning in the repository's security settings.
2. **Branch ruleset on `main`:** require pull requests and these status checks:
   `DSO-02 Secret scanning`, `DSO-03 SAST (CodeQL)` / `DSO-03 SAST (CodeQL, Python)`, `DSO-04 Dependency review`, `DSO-05 IaC scan (Trivy config)`, `DSO-06 Unit and integration tests`, the `AI …` jobs, and `CodeQL` code-scanning results at High.
3. **Environments:**

   | Environment | Protection | Secrets / variables |
   |---|---|---|
   | `production` | required reviewers (release approvers); deployment branch `main` | cloud OIDC identifiers |
   | `production-ai` | required reviewers, including the AI risk owner; branch `main` | cloud OIDC identifiers |
   | `staging` | branch `main` | `STAGING_MODEL_API_KEY` |

4. **Repository secrets and variables:** `TEST_MODEL_API_KEY` (secret, for the behaviour suites) and `STAGING_URL` (variable, for DAST).
5. **Packages:** the workflows push to `ghcr.io/<owner>/<repo>/classic` and `/ai` with `GITHUB_TOKEN`. Repository names in GHCR must be lowercase.
6. **Git LFS** for model weights (`git lfs track "app-ai/models/**"`).
7. **Cloud OIDC (DSO-13):** replace the placeholder login step with one of the options below, pinned by SHA, and trust only `repo:<owner>/<repo>:environment:production` (or `production-ai`):

   | Cloud | Login | Cluster |
   |---|---|---|
   | AWS | `aws-actions/configure-aws-credentials` with `role-to-assume` | EKS |
   | Azure | `azure/login` with federated credential | AKS |
   | Google Cloud | `google-github-actions/auth` with Workload Identity Federation | GKE |
   | Oracle Cloud | OCI identity token exchange to OCI IAM | OKE |

8. **Model signing:** add a `train-model.yml` workflow that signs the model with `model_signing sign` on `main`; the AI pipeline verifies against that workflow's identity.

## 10. Files the workflows expect in the app folders

| Path | Used by |
|---|---|
| `app-classic/pom.xml`, `app-classic/Dockerfile` (base image pinned by digest) | `test`, `package` |
| `app-ai/Dockerfile` | `package` |
| `app-ai/requirements-ci.lock`, hashed; includes `pytest`, `modelscan==0.8.8`, `model-signing==1.1.1` | `ai-source`, `ai-behaviour` |
| `app-ai/tests/data/`, `tests/agent_security/`, `tests/rag/`, `tests/guardrails/` | AI-01, 07, 08, 09 |
| `app-ai/promptfooconfig.yaml`, `app-ai/redteam-pr.yaml` | AI-05, 06 |
| `app-ai/redteam-full.yaml`, `app-ai/redteam/garak-nightly.yaml` | nightly workflow |
| `app-ai/models/agent-model/` + `agent-model.sig` | AI-02, 03 |
| `app-ai/data/`, `prompts/`, `guardrails/`, `tools.yaml`, `MODEL_CARD.md` | AIBOM, governance summary |

## 11. Running the "break it" demos

Use a throwaway branch and open a pull request; nothing reaches `main`.

| Demo | Change | Expected result |
|---|---|---|
| Canary key (1A) | Commit a **canary** AWS key (for example from a canary-token service) into `app-classic/src/main/resources/application.yml` | `DSO-02 Secret scanning` fails; the run stops at stage 2. Never use a real key |
| Old base image (1A) | Point the Dockerfile at an old base image | `DSO-08` image scan fails on push to a test branch with `package` enabled |
| Unauthorized tool (1B) | Add `send_email` to the agent's callable tools | `agent-security` fails `test_only_allowlisted_tools` |
| Unsigned model (1B) | Change one weight file without re-signing | `AI-03` signature verification fails |

The run logs shown in the presentation are simulated and labelled as such.

## 12. When a gate fails

1. Read the control ID in the failing job name (`DSO-xx …`).
2. Open the report (Security tab for SARIF, run artifacts for everything else).
3. **Real finding:** fix it in the same PR. **Leaked secret:** rotate it first, then remove it from history.
4. **False positive:** add a scoped, commented suppression in the tool's own file (`.gitleaksignore`, `.trivyignore`, Dependency-Check suppressions, test allowlists) and request review from a security champion.
5. **AI gate:** compare against the last green run and check whether the model version changed; attach the failing prompts to the PR.
6. **Compromised action or image** (the March 2026 Trivy scenario): find every run in the exposure window, rotate every secret those runs could read, re-pin to a known-good SHA or digest, rebuild and re-sign affected artifacts.

## 13. Presentation and animation assets

| Asset | What it is | How to rebuild |
|---|---|---|
| `presentation/index.html` | Animated walkthrough: real workflow code in the main frame, stage tracker in the picture-in-picture inset, 1A and 1B tracks | `python build_presentation.py` (reads the workflow files, so the code shown always matches) |
| `diagram/index.html` | "How DevSecOps Works" 16:9 hub diagram, 12 animated steps, Classic and AI versions, face-cam slot | edit `diagram/geometry.json`, then inject it into `template.html` |
| `deck/DevSecOps-on-GitHub-Actions.pptx` | 17 slides with click-by-click animations; narration in speaker notes | `node deck/build_deck.js && python deck/add_animations.py deck/DevSecOps-on-GitHub-Actions.pptx` |

The animation and the deck read the same `diagram/geometry.json`, so a change there updates both.

**Video format.** Every asset is built for picture-in-picture recording: the pipeline fills the main frame, and an inset (stage tracker or face cam) shows where the viewer is.

**Palette** (`diagram/palette.json`): black `#000000` studio background, `#1A1A1A` panels, warm sepia `#2C1F1D` delivery zone, white `#FFFFFF` text, muted olive `#818151` accent text, rust `#8C3827` brand badge, sage `#4E543A` server nodes, peach `#D9A282` highlights, cream `#F3EEE3` caption bar and step badges, burnt orange `#D9541E` core flow, electric blue `#2F6BFF` AI lane, hot pink `#FF3D8B` failed gates, sand `#D8CBB3` secondary text. Keyboard controls in the animations: ← → to step, Space to pause.

## 14. Framework mapping

| Framework | Where it shows up |
|---|---|
| OWASP Top 10 for Agentic Applications 2026 (ASI01–ASI10) | `ai-behaviour` matrix comments; ASI01 goal hijack (red team, guardrails), ASI02 tool misuse, ASI03 identity abuse, ASI05 code execution, ASI07 inter-agent messages, ASI08 cascading failures, ASI09 human-agent trust (agent suite), ASI04 supply chain (model scan, signature, AIBOM), ASI06 memory and context poisoning (RAG suite), ASI10 rogue agents (runtime, AI-11) |
| SLSA / supply-chain integrity | SHA pinning, digest-only references, keyless signing, signed attestations, verify-before-deploy |
| NIST SSDF | secret scanning, SAST, SCA, tests and evidence retention on every change |
| NIST AI RMF | governance evidence and named approver (Govern), nightly red team and runtime telemetry (Measure, Manage) |

## 15. References

- Trivy GitHub Actions compromise, March 2026 (CVE-2026-33634): Snyk and Wiz incident write-ups
- GitHub changelog: deprecation of CodeQL Action v3 (December 2026)
- Gitleaks: `detect`/`protect` deprecated in v8.19.0 in favour of `git` and `dir`
- OpenSSF Model Signing v1.0 and the Sigstore model-validation operator
- OWASP Top 10 for Agentic Applications 2026 (published 9 December 2025)
- OWASP Dependency-Check: NVD API key strongly recommended

---

© John Kayode-Abusi · SecureTechWithJKA. This pipeline, the series structure and the control model are part of the DevSecOps series.
