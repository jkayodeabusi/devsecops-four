#!/usr/bin/env python3
"""Build the animated GitLab walkthrough (presentation/index.html) from the real
pipeline files, so the code on screen is always exactly the code in the repo."""
import json
import pathlib

ROOT = pathlib.Path(__file__).parent
FILES = {
    "root": ".gitlab-ci.yml",
    "source": "ci/source.yml",
    "classic": "ci/classic.yml",
    "ai": "ci/ai.yml",
    "nightly": "ci/redteam-nightly.yml",
}
code = {k: (ROOT / v).read_text().splitlines() for k, v in FILES.items()}


def rng(file, start, end):
    """Highlight from the first line containing `start` to the next line containing `end`."""
    lines = code[file]
    s = next(i for i, l in enumerate(lines) if start in l)
    e = next(i for i in range(s, len(lines)) if end in lines[i])
    return [s, e]


S = []


def flow(track, title, narration, callout, recap=False):
    S.append(dict(track=track, kind="flow", title=title, narration=narration,
                  callout=callout, recap=recap, stage=None, ai=False))


def step(track, file, ranges, stage, title, narration, callout, ai=False, log=None):
    S.append(dict(track=track, kind="alert" if log else "code", file=file,
                  ranges=[rng(file, a, b) for a, b in ranges], stage=stage, ai=ai,
                  title=title, narration=narration, callout=callout, log=log))


# ------------------------------ 2A CLASSIC ---------------------------------
T = "classic"
flow(T, "How a DevSecOps pipeline works on GitLab",
     "A merge request starts a GitLab CI/CD pipeline. The change then passes eight stages, and every stage is a gate: if a check fails, the change stops there.",
     "8 stages, every stage a gate")
step(T, "root", [("#  Same 8-stage model", "#    8 Operate")], 1,
     "The same stage model as Part 1",
     "The root file maps every stage to its control IDs. Only the syntax changes from GitHub Actions; the controls do not.",
     "Same model, GitLab syntax")
step(T, "root", [("# DSO-01: run pipelines for merge", "on_new_commit: interruptible")], 1,
     "Pre-flight: run once, cancel stale pipelines",
     "Pipelines run for merge requests and the default branch, never twice for the same commit. A newer push cancels an older pipeline.",
     "One pipeline per change")
step(T, "root", [("# DSO-01: every image is pinned", "COSIGN_VERSION")], 1,
     "Pre-flight: every image pinned",
     "No :latest anywhere. In March 2026 Trivy's own images were poisoned, so each tag also gets its digest before recording.",
     "Digest, not latest")
step(T, "source", [("secrets:gitleaks:", "entrypoint: [\"\"]"), ("# MR: scan only the commits", "--report-format junit")], 2,
     "Source: secrets, and the entrypoint trap",
     "Scanner images set the tool as ENTRYPOINT, so entrypoint: [\"\"] is required. gitleaks scans only the MR's commits and reports to the MR test summary.",
     "Entrypoint reset")
step(T, "source", [("sast:semgrep:", "sast: gl-sast-semgrep.json")], 2,
     "Source: SAST with pinned Semgrep rulesets",
     "Pinned rulesets instead of --config auto, so results do not drift. Findings go to the merge request security widget.",
     "Findings in the MR")
step(T, "source", [(".sca-trivy:", "junit: reports/sca-*.xml")], 2,
     "Source: dependency scanning per app",
     "One Trivy template, extended for each app. Fixable High or Critical dependencies fail the job and appear in the MR test summary.",
     "One template, two apps")
step(T, "source", [("iac:checkov:", "results_gitlab_sast.json")], 2,
     "Source: IaC and Dockerfile checks",
     "Checkov scans Dockerfiles, Kubernetes manifests and Terraform. Exceptions are inline skip comments with a reason, reviewed like code.",
     "Exceptions as code")
step(T, "classic", [("classic:test:", "junit: app-classic/target")], 3,
     "Test: one Maven run, results in the MR",
     "Maven verify runs unit and integration tests once, with a dependency cache. JUnit results show in the merge request.",
     "Tests in the MR")
step(T, "classic", [("classic:build:", "dotenv: build.env")], 4,
     "Package: build on the default branch, keep the digest",
     "Docker-in-Docker over TLS builds and pushes the image. The digest is passed on through a dotenv report, so later jobs never use a tag.",
     "Digest via dotenv")
step(T, "classic", [("classic:image-scan:", "container_scanning: gl-container")], 4,
     "Package: scan the image that will ship",
     "Trivy scans the pushed digest with GitLab's report template, so findings land in the container scanning report.",
     "Scan what ships")
step(T, "classic", [("classic:sign:", "--predicate gl-sbom-classic")], 4,
     "Package: keyless signing with id_tokens",
     "GitLab issues an OIDC token with audience sigstore. Cosign signs the digest and attaches the SBOM as a signed attestation; no key is stored.",
     "Signed or it does not ship")
step(T, "classic", [("classic:deploy:", '--certificate-oidc-issuer "${CI_SERVER_URL}"')], 5,
     "Release gate: a protected environment",
     "The deploy job is manual on a protected environment, so only the release group can run it. It first refuses any image this pipeline did not sign.",
     "Protected environment")
step(T, "classic", [("# Exchange CLOUD_ID_TOKEN", "# - kubectl")], 6,
     "Deploy with OIDC to EKS, AKS, GKE or OKE",
     "A second id_token is exchanged for short-lived cloud credentials. One deployment runs at a time, and it is never cancelled half-way.",
     "No stored cloud keys")
step(T, "classic", [("classic:dast:", "paths: [zap-report.html]")], 7,
     "Verify: DAST against staging",
     "OWASP ZAP runs a passive baseline scan against staging, and the report is kept as a job artifact.",
     "Test the running app")
step(T, "source", [("# --redact keeps the secret", "--report-format junit")], 2,
     "Break it: commit a canary AWS key",
     "A canary key is pushed in a merge request. gitleaks finds it, the job fails, and the finding shows in the MR test summary.",
     "Blocked at Source",
     log=["$ git commit -am \"add s3 config\"   # contains a canary AWS key",
          "$ gitleaks git --log-opts=\"$RANGE\" --redact --exit-code 1 ...",
          "Finding:     aws_access_key_id = REDACTED",
          "RuleID:      aws-access-token",
          "File:        app-classic/src/main/resources/application.yml",
          "WRN leaks found: 1",
          "ERROR: Job failed: exit code 1"])
flow(T, "Recap: eight gates, every report in the MR",
     "Every stage ran a control with a gate that can fail, and every finding showed up in the merge request. Next: the same pipeline with an AI lane.",
     "Next: the AI lane", recap=True)

# --------------------------------- 2B AI -----------------------------------
T = "ai"
flow(T, "The same pipeline, plus an AI lane",
     "An AI service ships data, model weights, prompts and agent tools. The pipeline keeps all eight stages and adds AI jobs beside them.",
     "Same 8 stages + AI lane")
step(T, "ai", [("#  Episode 2B", "#  Agentic risks map")], 2,
     "The AI lane, in its own file",
     "ci/ai.yml adds the AI jobs. The core source jobs still come from ci/source.yml, so nothing is duplicated.",
     "AI adds a lane", ai=True)
step(T, "ai", [("ai:data:", "junit: reports/ai-data.xml")], 2,
     "Source: validate the data",
     "Schema, label balance and PII checks run on the datasets before any model uses them.",
     "Data is supply chain", ai=True)
step(T, "ai", [("ai:model-scan:", "paths: [reports/modelscan.json]")], 2,
     "Source: scan model files",
     "modelscan reads model files without loading them. A 2026 proof of concept bypassed it, so it is one layer only.",
     "Weights can execute", ai=True)
step(T, "ai", [("ai:model-verify:", "--identity_provider")], 2,
     "Source: verify the model signature",
     "OpenSSF model-signing checks every weight file against a keyless signature made by this project's own pipeline. This is the hard gate.",
     "Signed model only", ai=True)
step(T, "ai", [("ai:llm-eval:", "redteam-pr.yaml")], 3,
     "Test: quality eval and a fast red team",
     "promptfoo checks that answers stay correct, then runs a small red-team set for prompt injection, jailbreaks and data leakage on every MR.",
     "Fast red team per MR", ai=True)
step(T, "ai", [("ai:pytest-suites:", "junit: reports/ai-*.xml")], 3,
     "Test: agent, RAG and guardrail suites in parallel",
     "One job, three suites through parallel:matrix. Each suite reports JUnit, so every AI test result shows in the merge request.",
     "Least agency, tested", ai=True)
step(T, "ai", [("# AI-04: model + SHA-256", "--output aibom.cdx.json"), ("- cosign attest --yes --type cyclonedx --predicate gl-sbom-ai", "--predicate aibom.cdx.json")], 4,
     "Package: AIBOM beside the SBOM",
     "The AIBOM lists the model and its hashes, datasets, prompts, guardrails and agent tools. Both BOMs are attached to the image as signed attestations.",
     "Model + prompts + tools", ai=True)
step(T, "ai", [("ai:deploy:", "deployment_tier: production"), ("# DSO-11: verify the signature AND", "> /dev/null")], 5,
     "Release gate: one approval for code and AI risk",
     "The protected environment's deployers include the AI risk owner. The job keeps the AI evidence and verifies both the signature and the AIBOM attestation.",
     "One gate, both risks", ai=True)
step(T, "nightly", [(".nightly:", "timeout: 2h"), ("redteam:garak:", "garak-nightly.yaml")], 7,
     "Verify: deep red team every night",
     "A pipeline schedule runs garak and a full promptfoo sweep against staging. Findings become issues; they never block a merge request.",
     "Nightly deep red team", ai=True)
step(T, "ai", [("# AI-07 agent security", "- SUITE: [agent_security")], 3,
     "Break it: the agent calls a tool it should not",
     "A merge request lets the agent send email. The tool-allowlist test fails and the change never reaches the package stage.",
     "Unauthorized tool blocked", ai=True,
     log=["$ git commit -am \"agent: allow send_email for follow-ups\"",
          "$ pytest app-ai/tests/agent_security --junitxml=reports/ai-agent_security.xml",
          "test_tool_allowlist.py::test_only_allowlisted_tools FAILED",
          "E  AssertionError: agent called non-allowlisted tool 'send_email'",
          "E  allowlist = ['search_docs', 'create_ticket']",
          "=== 1 failed, 23 passed ===",
          "ERROR: Job failed: exit code 1"])
flow(T, "Recap: AI is an added lane, not a new pipeline",
     "Data, weights, prompts and tools were scanned, tested, inventoried and signed before one approval. Next: the same model on Azure DevOps.",
     "Next: Azure DevOps", recap=True)

for i, s in enumerate(S):
    s["id"] = i

html = (ROOT / "presentation_template.html").read_text()
html = html.replace("/*__CODE__*/", json.dumps(code)).replace("/*__STEPS__*/", json.dumps(S)) \
           .replace("/*__FILES__*/", json.dumps(FILES))
out = ROOT / "presentation" / "index.html"
out.write_text(html)
print(f"wrote {out} with {len(S)} steps")
for s in S:
    if s["kind"] != "flow":
        print(f"  {s['track']:7} {s['file']:8} " + ", ".join(f"{a+1}-{b+1}" for a, b in s["ranges"]) + f"  {s['title'][:50]}")
