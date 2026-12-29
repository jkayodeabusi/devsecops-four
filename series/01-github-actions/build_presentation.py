#!/usr/bin/env python3
"""Build the animated presentation (index.html) from the real workflow files,
so the code on screen is always exactly the code in the repo."""
import json
import pathlib

ROOT = pathlib.Path(__file__).parent
WF = ROOT / ".github" / "workflows"
FILES = {
    "classic": "devsecops-classic.yml",
    "ai": "devsecops-ai.yml",
    "nightly": "ai-redteam-nightly.yml",
}
code = {k: (WF / v).read_text().splitlines() for k, v in FILES.items()}


def rng(file, anchor, length):
    lines = code[file]
    for i, line in enumerate(lines):
        if anchor in line:
            return [i, i + length - 1]
    raise SystemExit(f"anchor not found in {file}: {anchor!r}")


S = []  # steps


def flow(track, title, narration, callout, recap=False):
    S.append(dict(track=track, kind="flow", title=title, narration=narration,
                  callout=callout, recap=recap, stage=None, ai=False))


def step(track, file, ranges, stage, title, narration, callout, ai=False, log=None, pip=None):
    S.append(dict(track=track, kind="alert" if log else "code", file=file,
                  ranges=[rng(file, a, n) for a, n in ranges], stage=stage, ai=ai,
                  title=title, narration=narration, callout=callout, log=log, pip=pip))


# ------------------------------- 1A CLASSIC --------------------------------
T = "classic"
flow(T, "How a DevSecOps pipeline works",
     "A push or pull request starts GitHub Actions. The change then passes eight stages, and every stage is a gate: if a check fails, the change stops there.",
     "8 stages, every stage a gate")
step(T, "classic", [("#  Stage model (same 8 stages", 9)], 1,
     "One stage model, written into the file",
     "The header maps every job to a stage and a control ID. The same eight stages appear on GitLab, Azure DevOps and Jenkins later in the series.",
     "Same model on every platform")
step(T, "classic", [("#  Every third-party action is pinned", 6)], 1,
     "Pre-flight: pin every action by commit SHA",
     "A tag can be moved; a commit SHA cannot. In March 2026, 75 of 76 trivy-action tags were force-pushed to a credential stealer.",
     "Pin by SHA")
step(T, "classic", [("# DSO-01: the default token", 9)], 1,
     "Pre-flight: least-privilege token",
     "The workflow token can only read the repository. Each job asks for the one extra permission it needs, and a newer push cancels an older run.",
     "Read-only by default")
step(T, "classic", [("      - name: Install gitleaks and verify its checksum", 21)], 2,
     "Source: secret scanning with gitleaks",
     "The gitleaks binary runs only if its checksum matches the release. It scans just the commits in this change and redacts any secret from the log.",
     "Secrets first, fastest")
step(T, "classic", [("      - name: Initialize CodeQL for Java", 12)], 2,
     "Source: SAST with CodeQL v4",
     "CodeQL v4 analyses the Java source with the security-extended queries. Only this job may write code-scanning alerts.",
     "CodeQL v4, not v3")
step(T, "classic", [("      - name: Block new High/Critical vulnerabilities and disallowed", 6)], 2,
     "Source: dependency review",
     "Dependabot updates dependencies in the background. This step is the gate: a pull request cannot add a High or Critical vulnerability.",
     "No new vulnerable deps")
step(T, "classic", [("      - name: Scan Dockerfile, Kubernetes manifests", 10)], 2,
     "Source: IaC and Dockerfile scanning",
     "Trivy checks the Dockerfile, Kubernetes manifests and Terraform. The scanner version is pinned, and exit-code 1 makes the gate able to fail.",
     "Exit code = gate")
step(T, "classic", [("      - name: Set up JDK 21", 9)], 3,
     "Test: one Maven run, evidence kept",
     "Maven verify compiles and runs unit and integration tests once. The JUnit reports are kept as evidence.",
     "Tests once, evidence kept")
step(T, "classic", [("      - name: DSO-07 Build the image", 14)], 4,
     "Package: build, push, keep the digest",
     "The image is pushed to GHCR and its digest is captured. From here on, every step refers to the image by digest, never by tag.",
     "Digest, not tag")
step(T, "classic", [("      - name: DSO-08 Scan the pushed image", 10)], 4,
     "Package: scan the image that will ship",
     "Trivy scans the pushed image by digest and fails on fixable High or Critical vulnerabilities.",
     "Scan what ships")
step(T, "classic", [("      - name: DSO-09 Generate a CycloneDX SBOM", 18)], 4,
     "Package: SBOM, then sign and attest",
     "Syft writes a CycloneDX SBOM. Cosign signs the image keylessly with the workflow's OIDC identity and attaches the SBOM as a signed attestation.",
     "Signed or it does not ship")
step(T, "classic", [("    environment: production", 1), ("      - name: DSO-11 Refuse anything", 5)], 5,
     "Release gate: one approval, then verify",
     "The production environment pauses the job until a named reviewer approves. The job then refuses any image this workflow did not sign.",
     "One approval, recorded")
step(T, "classic", [("      - name: DSO-13 Log in to the cloud with OIDC", 15)], 6,
     "Deploy with OIDC to EKS, AKS, GKE or OKE",
     "No cloud keys are stored. The job logs in through workload identity federation and deploys the signed digest.",
     "No stored cloud keys")
step(T, "classic", [("  dast:", 15)], 7,
     "Verify: DAST against staging",
     "OWASP ZAP runs a passive scan against the running staging app and keeps its report as evidence.",
     "Test the running app")
step(T, "classic", [("      - name: Scan only the commits this change adds", 8)], 2,
     "Break it: commit a canary AWS key",
     "A canary key is committed on a branch. gitleaks finds it in seconds and the run stops at stage 2, before anything is built.",
     "Blocked at Source",
     log=["$ git commit -am \"add s3 config\"   # contains a canary AWS key",
          "Run gitleaks git --log-opts=\"$RANGE\" --redact --exit-code 1 .",
          "Finding:     aws_access_key_id = REDACTED",
          "RuleID:      aws-access-token",
          "File:        app-classic/src/main/resources/application.yml",
          "WRN leaks found: 1",
          "Error: Process completed with exit code 1."])
flow(T, "Recap: eight gates, one pipeline",
     "Every stage ran a control with a gate that can fail. Next: the same pipeline with an AI lane added.",
     "Next: the AI lane", recap=True)

# --------------------------------- 1B AI -----------------------------------
T = "ai"
flow(T, "The same pipeline, plus an AI lane",
     "An AI service ships data, model weights, prompts and agent tools. The pipeline keeps all eight stages and adds AI checks beside them.",
     "Same 8 stages + AI lane")
step(T, "ai", [("#  This is the SAME 8-stage pipeline", 7)], 2,
     "The AI lane, mapped to the stages",
     "Each AI control sits beside a core stage. Agentic risks map to the OWASP Top 10 for Agentic Applications 2026.",
     "AI adds a lane", ai=True)
step(T, "ai", [("      - name: AI-01 Validate training", 4)], 2,
     "Source: validate the data",
     "Schema, label balance and PII checks run on the datasets before any model uses them.",
     "Data is supply chain", ai=True)
step(T, "ai", [("      - name: AI-02 Scan model files", 6)], 2,
     "Source: scan model files",
     "Loading a pickle-based model can run code. modelscan reads the file without loading it, but it can be bypassed, so it is one layer only.",
     "Weights can execute", ai=True)
step(T, "ai", [("      - name: AI-03 Verify the model", 8)], 2,
     "Source: verify the model signature",
     "OpenSSF model-signing checks every weight file against a signature made by the training workflow. This is the hard gate.",
     "Signed model only", ai=True)
step(T, "ai", [("        include:", 10)], 3,
     "Test: quality eval and a fast red team",
     "promptfoo checks answers stay correct, then runs a small red-team set for prompt injection, jailbreaks and data leakage on every PR.",
     "Fast red team per PR", ai=True)
step(T, "ai", [("          # AI-07 agent security", 13)], 3,
     "Test: agent, RAG and guardrail suites",
     "pytest suites prove the agent only calls allowlisted tools, runs code in a sandbox, keeps tenants apart in RAG, and keeps known bypasses blocked.",
     "Least agency, tested", ai=True)
step(T, "ai", [("      - name: AI-04 AI bill of materials", 13)], 4,
     "Package: AIBOM beside the SBOM",
     "The AIBOM lists the model and its hashes, datasets, prompts, guardrails and agent tools. Both BOMs are attached to the image as signed attestations.",
     "Model + prompts + tools", ai=True)
step(T, "ai", [("      - name: AI-10 Governance evidence", 22)], 5,
     "Release gate: one approval for code and AI risk",
     "The approver sees the AI evidence on the run page. Deploy then verifies the signature and that the AIBOM attestation exists.",
     "One gate, both risks", ai=True)
step(T, "nightly", [("  garak:", 22)], 7,
     "Verify: deep red team every night",
     "garak and a full promptfoo sweep probe staging nightly. They are slow and cost tokens, so they open issues instead of blocking PRs.",
     "Nightly deep red team", ai=True)
step(T, "ai", [("          - suite: agent-security", 2)], 3,
     "Break it: the agent calls a tool it should not",
     "A pull request lets the agent send email. The tool-allowlist test fails and the change never reaches the package stage.",
     "Unauthorized tool blocked", ai=True,
     log=["$ git commit -am \"agent: allow send_email for follow-ups\"",
          "Run pytest app-ai/tests/agent_security --junitxml=reports/agent-security.xml",
          "test_tool_allowlist.py::test_only_allowlisted_tools FAILED",
          "E  AssertionError: agent called non-allowlisted tool 'send_email'",
          "E  allowlist = ['search_docs', 'create_ticket']",
          "=== 1 failed, 23 passed ===",
          "Error: Process completed with exit code 1."])
flow(T, "Recap: AI is an added lane, not a new pipeline",
     "Data, weights, prompts and tools are scanned, tested, inventoried and signed before one approval. Next: the same model on GitLab CI.",
     "Next: GitLab CI", recap=True)

for i, s in enumerate(S):
    s["id"] = i

html = (ROOT / "presentation_template.html").read_text()
html = html.replace("/*__CODE__*/", json.dumps(code)).replace("/*__STEPS__*/", json.dumps(S)) \
           .replace("/*__FILES__*/", json.dumps(FILES))
out = ROOT / "presentation" / "index.html"
out.parent.mkdir(exist_ok=True)
out.write_text(html)
print(f"wrote {out} with {len(S)} steps")
