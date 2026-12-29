#!/usr/bin/env python3
"""Hub-diagram geometry for all four platforms (classic + AI lanes).

Nodes, lanes and zones are reused unchanged from the Part 2 hub diagram, so the
four platform hubs have the same picture; only labels and step text change.
Output: hub_geometry.json, used by the hub animation and the deck."""
import json
import pathlib

HERE = pathlib.Path(__file__).resolve().parent
BASE = json.loads(pathlib.Path("/home/claude/gl-devsecops/diagram/geometry.json").read_text())

P = {
    "gh": dict(name="GitHub Actions", hub=["GitHub", "Actions"], change="pull request", short="PR",
               repo=["GitHub repo", "pull request"], scan_sub="CodeQL · gitleaks",
               build_sub="Trivy · SBOM · attest", gate=["Approval gate", "env reviewers"],
               start="The pull request starts the workflows; actions are pinned by SHA",
               findings=("Findings in Security tab", "Every tool's SARIF lands in the Security tab; a High finding fails"),
               sign="The image is scanned, gets an SBOM, is signed keylessly and attested",
               wait="Deploy waits on the production environment",
               approved="A required reviewer approves; GitHub records who",
               oidc="Deploy with an OIDC token (id-token: write). No cloud keys stored",
               verify="cosign and gh attestation verify: only this workflow's image ships",
               green="The PR shows green checks and every finding",
               ai_top="modelscan · model-signing", ai_build="GitHub Models · promptfoo", ai_gate="AIBOM attestation"),
    "gl": dict(name="GitLab CI/CD", hub=["GitLab", "CI/CD"], change="merge request", short="MR",
               repo=["GitLab project", "merge request"], scan_sub="gitleaks · policy jobs",
               build_sub="Trivy · SBOM · Cosign", gate=["Approval gate", "protected env"],
               start="The MR starts the pipeline; policy jobs are injected first",
               findings=("Findings in the MR", "Findings land in the MR; an approval policy can require security"),
               sign="The image is scanned, gets an SBOM and is signed keylessly",
               wait="Deploy waits on a protected environment",
               approved="An allowed deployer approves, and GitLab records who",
               oidc="Deploy with an OIDC id_token. No cloud keys are stored",
               verify="Only the image this pipeline signed is deployed",
               green="The merge request shows the pipeline and every report",
               ai_top="modelscan · model-signing", ai_build="promptfoo · agent · RAG", ai_gate="Model Registry"),
    "ado": dict(name="Azure DevOps", hub=["Azure", "Pipelines"], change="pull request", short="PR",
                repo=["Azure Repo", "pull request"], scan_sub="Advanced Security",
                build_sub="Trivy · Notation", gate=["Env checks", "approvals · template"],
                start="Build validation runs the pipeline; it must extend the security template",
                findings=("Alerts on the PR", "Findings in Advanced Security and as PR annotations; a High fails"),
                sign="The image is scanned, gets an SBOM and is signed with a Key Vault key",
                wait="The stage waits for the environment's checks",
                approved="Approvers sign off; the checks live outside the YAML",
                oidc="Deploy through a workload identity service connection",
                verify="Notation verify: only our Key Vault certificate is trusted",
                green="The PR shows the build validation result and every alert",
                ai_top="modelscan · KV key", ai_build="Foundry · promptfoo", ai_gate="AIBOM + approvals"),
    "jk": dict(name="Jenkins", hub=["Jenkins", ""], change="pull request", short="PR",
               repo=["Git repo", "PR or branch"], scan_sub="pods · Warnings NG",
               build_sub="Trivy · Cosign + KMS", gate=["input step", "release-approvers"],
               start="The multibranch job builds it with the pinned shared library",
               findings=("Security findings view", "Warnings NG shows every SARIF; scanner exit codes gate"),
               sign="The image is scanned, gets an SBOM and is signed with a KMS key",
               wait="The input step waits; no agent pod is held",
               approved="Only release-approvers can submit (folder RBAC)",
               oidc="Jenkins mints its own OIDC token for the cloud",
               verify="cosign verify with the KMS key: only our signature passes",
               green="The build page shows tests, findings and fingerprints",
               ai_top="modelscan · lib key", ai_build="local GPU · garak", ai_gate="ai-risk-owners"),
}


def classic(k, p):
    return [
        ["dev", "repo", f"Open a {p['short']}", f"A developer pushes a branch and opens a {p['change']}"],
        ["repo", "hub", "Pipeline starts", p["start"]],
        ["hub", "top", "Scan the code", "Scan for secrets, code flaws, risky dependencies and IaC"],
        ["top", "hub", p["findings"][0], p["findings"][1]],
        ["hub", "build", "Build the image", "On main, the code becomes a container image"],
        ["build", "hub", "Scan, SBOM, sign", p["sign"]],
        ["hub", "right", "Wait for approval", p["wait"]],
        ["right", "hub", "Approved", p["approved"]],
        ["hub", "cluster", "Deploy with OIDC", p["oidc"]],
        ["cluster", "hub", "Signature verified", p["verify"]],
        ["hub", "dev", f"{p['short']} shows green", p["green"]],
        ["cluster", "dev", "Watch production", "Scanning and monitoring keep watching production"],
    ]


def ai(k, p):
    base = [list(s) for s in BASE["versions"]["ai"]["steps"]]
    # keep shape and short labels, make the narration platform-specific
    base[0][3] = f"An ML engineer opens a {p['change']} with code, model and prompts"
    base[1][3] = "The AI lane starts beside the classic stages"
    base[8][3] = p["oidc"].replace("Deploy", "Deploy the AI app")
    return base


versions = {}
for k, p in P.items():
    labels = dict(BASE["versions"]["classic"]["labels"])
    labels.update(top=["Code scanners", p["scan_sub"]], build=["Build & sign", p["build_sub"]],
                  right=p["gate"], repo=p["repo"])
    versions[f"{k}-classic"] = dict(name="Classic pipeline", platform=p["name"], hub=p["hub"],
                                    kicker=f"{p['name']} · classic pipeline",
                                    sub="classic pipeline", zone=["Security", "Gates"], labels=labels,
                                    aiNodes=[], steps=classic(k, p))
    ailabels = dict(BASE["versions"]["ai"]["labels"])
    ailabels.update(top=["AI checks", p["ai_top"]], build=["Red team tests", p["ai_build"]],
                    right=["Risk sign-off", p["ai_gate"]], repo=[p["repo"][0], "code · model · prompts"])
    versions[f"{k}-ai"] = dict(name="AI workload", platform=p["name"], hub=p["hub"],
                               kicker=f"{p['name']} · AI workload lane",
                               sub="for AI workloads", zone=["AI Security", "Gates"], labels=ailabels,
                               aiNodes=BASE["versions"]["ai"]["aiNodes"], steps=ai(k, p))

out = dict(canvas=BASE["canvas"], zones=BASE["zones"], nodes=BASE["nodes"], lanes=BASE["lanes"], versions=versions)
(HERE / "hub_geometry.json").write_text(json.dumps(out, indent=1, ensure_ascii=False))
print("hub_geometry.json:", ", ".join(versions))
