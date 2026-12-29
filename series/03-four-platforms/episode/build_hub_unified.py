#!/usr/bin/env python3
"""ONE classic and ONE AI hub diagram for all four platforms.

The picture and the 12 steps are platform-neutral. Where a platform does a step
differently, the step carries an annotation with one line per platform; where all
four behave the same, it carries a single "same on all four" line.
Output: hub_unified.json (used by hub/index.html and the episode deck)."""
import json
import pathlib

HERE = pathlib.Path(__file__).resolve().parent
BASE = json.loads(pathlib.Path("/home/claude/gl-devsecops/diagram/geometry.json").read_text())


def d(gh, gl, ado, jk):
    return {"gh": gh, "gl": gl, "ado": ado, "jk": jk}


OIDC = d("id-token: write; subject names the environment",
         "id_tokens per job, or the agent for Kubernetes",
         "Workload identity on the service connection",
         "Jenkins mints the token (OIDC Provider plugin)")

CLASSIC = [
    ["dev", "repo", "Open a change", "A developer pushes a branch and opens a pull or merge request",
     d("Pull request", "Merge request", "Pull request + build validation policy", "Pull request in a multibranch job")],
    ["repo", "hub", "Pipeline starts", "The change starts the pipeline from a pinned, reviewed definition",
     d("Actions pinned by SHA; org policy can enforce it", "Policy project injects jobs devs can't delete",
       "Must extend the security template (checked)", "Shared library pinned to a release tag")],
    ["hub", "top", "Scan the code", "gitleaks, Semgrep, Trivy and Checkov scan secrets, code, dependencies and IaC", None],
    ["top", "hub", "Findings reported", "Findings land on the change; a High finding fails the gate",
     d("Security tab via SARIF", "MR widget; approval policy can require security",
       "Advanced Security alerts + PR annotations", "Warnings NG view; exit codes gate")],
    ["hub", "build", "Build the image", "On main, the code becomes a container image, referenced by digest", None],
    ["build", "hub", "Scan, SBOM, sign", "The image is scanned, gets a CycloneDX SBOM and is signed",
     d("Keyless Cosign + build attestation", "Keyless Cosign (GitLab.com only)",
       "Notation, key in Azure Key Vault", "Cosign with a cloud KMS key")],
    ["hub", "right", "Wait for approval", "Deployment pauses for one recorded human approval",
     d("Environment required reviewers", "Protected environment, manual job",
       "Environment checks, set outside the YAML", "input step; folder RBAC limits who submits")],
    ["right", "hub", "Approved", "An allowed approver says yes, and the platform records who", None],
    ["hub", "cluster", "Deploy with OIDC", "Short-lived OIDC credentials to EKS, AKS, GKE or OKE. No stored cloud keys", OIDC],
    ["cluster", "hub", "Signature verified", "Only the image this pipeline signed is deployed",
     d("cosign verify + gh attestation verify", "cosign verify with project identity",
       "Notation verify with trust policy", "cosign verify --key <KMS key>")],
    ["hub", "dev", "Change shows green", "The change shows the pipeline result and every report", None],
    ["cluster", "dev", "Watch production", "DAST and monitoring keep watching production", None],
]

AI_SHORT = [s[2] for s in BASE["versions"]["ai"]["steps"]]
AI = [
    ["dev", "repo", AI_SHORT[0], "An ML engineer opens a change with code, model and prompts", None],
    ["repo", "hub", AI_SHORT[1], "The AI lane starts beside the classic stages", None],
    ["hub", "top", AI_SHORT[2], "Data tests, modelscan, and the model's signature is verified",
     d("model_signing sigstore (keyless)", "model_signing sigstore + Model Registry",
       "model_signing key, public key from Key Vault", "Key from shared library; weights fingerprinted")],
    ["top", "hub", AI_SHORT[3], "An unsigned or changed model stops here", None],
    ["hub", "build", AI_SHORT[4], "promptfoo eval and PR red team, plus agent, RAG and guardrail suites",
     d("GitHub Models: no stored API key", "Model key from GitLab Secrets Manager",
       "Foundry AI Red Teaming Agent (PyRIT)", "Model in a GPU pod; stays on your network")],
    ["build", "hub", AI_SHORT[5], "An agent calling a tool it should not fails the suite", None],
    ["hub", "right", AI_SHORT[6], "The AIBOM ships with the image as signed evidence",
     d("actions/attest with ML-BOM predicate", "cosign attest + Model Registry version",
       "ORAS referrer in ACR, signed with Notation", "cosign attest (KMS) + archived, fingerprinted")],
    ["right", "hub", AI_SHORT[7], "One approval covers code risk and AI risk",
     d("production-ai reviewers incl. AI risk owner", "Approval rules for the AI risk group (Premium)",
       "Approvals + Invoke REST API check", "input submitter: ai-risk-owners")],
    ["hub", "cluster", AI_SHORT[8], "The AI app deploys with its own scoped identity", OIDC],
    ["cluster", "hub", AI_SHORT[9], "Only the verified model and image run", None],
    ["hub", "dev", AI_SHORT[10], "Green checks plus the AI evidence on the change", None],
    ["cluster", "dev", AI_SHORT[11], "A scheduled run red-teams staging every night",
     d("schedule: cron, default branch only", "Pipeline schedule; policy can schedule group-wide",
       "schedules: always: true; history in Foundry", "cron on idle GPU nodes overnight")],
]


def version(name, sub, zone, labels, ai_nodes, steps):
    return dict(name=name, kicker=f"Four platforms · {name.lower()}", sub=sub, zone=zone,
                platform="All four platforms", hub=["CI/CD", "pipeline"], labels=labels, aiNodes=ai_nodes,
                steps=[s[:4] for s in steps], diffs=[s[4] for s in steps])


cl = dict(BASE["versions"]["classic"]["labels"])
cl.update(repo=["Source repo", "pull / merge request"], top=["Code scanners", "gitleaks · Semgrep · Trivy"],
          build=["Build & sign", "Trivy · SBOM · sign"], right=["Approval gate", "one human approval"])
al = dict(BASE["versions"]["ai"]["labels"])
al.update(repo=["Source repo", "code · model · prompts"], top=["AI checks", "modelscan · model signing"],
          build=["Red team tests", "promptfoo · agent · RAG"], right=["Risk sign-off", "AIBOM + approval"])

out = dict(canvas=BASE["canvas"], zones=BASE["zones"], nodes=BASE["nodes"], lanes=BASE["lanes"],
           platforms=[["gh", "GitHub"], ["gl", "GitLab"], ["ado", "Azure DevOps"], ["jk", "Jenkins"]],
           versions={"classic": version("Classic pipeline", "classic pipeline", ["Security", "Gates"], cl, [], CLASSIC),
                     "ai": version("AI workload", "for AI workloads", ["AI Security", "Gates"], al,
                                   BASE["versions"]["ai"]["aiNodes"], AI)})
(HERE / "hub_unified.json").write_text(json.dumps(out, indent=1, ensure_ascii=False))
for k, v in out["versions"].items():
    print(k, "steps with platform differences:", sum(1 for x in v["diffs"] if x))
