#!/usr/bin/env python3
"""Build the four-platform code walkthrough (walkthrough/index.html) from the REAL
pipeline files via spec.py, reusing the Part 2 walkthrough engine (light skin,
graphite code panel, stage-tracker inset, simulated break-it logs)."""
import json
import pathlib

from spec import BREAK, FILES, PLAT, SPEC, load, rng

HERE = pathlib.Path(__file__).resolve().parent
TEMPLATE = pathlib.Path("/home/claude/gl-devsecops/presentation_template.html")
code = load()
SHORT = {"gh": "GitHub", "gl": "GitLab", "ado": "Azure DevOps", "jk": "Jenkins"}
S = []


def flow(track, title, narration, callout, recap=False):
    S.append(dict(track=track, kind="flow", title=title, narration=narration, callout=callout,
                  recap=recap, stage=None, ai=False))


def step(track, plat, file, start, end, stage, title, narration, ai=False, log=None, callout=None):
    S.append(dict(track=track, kind="alert" if log else "code", file=file, ranges=[list(rng(code, file, start, end))],
                  stage=stage, ai=ai, title=f"{PLAT[plat]} · {title}", narration=narration,
                  callout=callout or f"Only on {SHORT[plat]}", log=log))


for lane in ("classic", "ai"):
    if lane == "classic":
        flow(lane, "Doing DevSecOps Engineering Across Leading CI/CD Workflow",
             "One DevSecOps pipeline on GitHub Actions, GitLab CI/CD, Azure DevOps and Jenkins. The stages and scanners stay the same; at every stage we look at the real code on each platform and what only that platform does.",
             "8 stages, 4 platforms")
    else:
        flow(lane, "The AI workload lane on four platforms",
             "Same AI checks everywhere: modelscan, model signing, promptfoo, garak, agent, RAG and guardrail suites, and an AIBOM. What changes is identity, where the model runs, and where evidence lives.",
             "AI checks on every platform")
    for (l, stage, plat, file, start, end, _hl, title, narr) in SPEC:
        if l != lane:
            continue
        step(lane, plat, file, start, end, stage, title, narr, ai=(lane == "ai"))
        if lane == "classic" and stage == 2 and plat == "jk":
            for (bp, bf, bs, be, _bh, log) in BREAK:
                step(lane, bp, bf, bs, be, 2, "Break it: commit a canary AWS key",
                     "A canary key in the change: gitleaks finds it, the job fails, and nothing later in the pipeline runs. The log is simulated for the demo.",
                     log=log, callout="Blocked at Source")
    if lane == "classic":
        flow(lane, "Recap: who controls the pipeline?",
             "GitHub: the workflow author inside org policy. GitLab: plus policies the project cannot remove. Azure DevOps: the security team's template, enforced by checks outside the YAML. Jenkins: you, for everything. Next: the AI lane.",
             "Next: the AI lane", recap=True)
    else:
        flow(lane, "Recap: same AI checks, different trust anchors",
             "Keyless signing on GitHub and GitLab.com; Key Vault and KMS keys on Azure DevOps and Jenkins. Models served by GitHub Models, Foundry, or your own GPU pod. Next: cloud-native pipelines on AWS, Azure, GCP and OCI.",
             "Next: cloud-native", recap=True)

for i, s in enumerate(S):
    s["id"] = i

t = TEMPLATE.read_text()
swaps = {
    "<title>DevSecOps on GitLab CI/CD</title>": "<title>Doing DevSecOps Engineering Across Leading CI/CD Workflow · code walkthrough</title>",
    'aria-label="Animated GitLab DevSecOps pipeline walkthrough"': 'aria-label="Animated four-platform DevSecOps pipeline walkthrough"',
    "<b>DevSecOps on GitLab CI/CD</b><span>Part 2 &middot; SecureTechWithJKA</span>":
        "<b>DevSecOps Across Leading CI/CD Workflow</b><span>GitHub &middot; GitLab &middot; Azure DevOps &middot; Jenkins &middot; @SecureTechWithJKA</span>",
    "2A &middot; Classic pipeline": "Classic pipeline",
    "2B &middot; AI workload": "AI workload",
    "AI lane appears in Episode 2B": "AI lane: switch to AI workload",
    "Developer opens a merge request  →  GitLab CI/CD starts the pipeline  →  every stage is a gate":
        "A change opens  →  GitHub · GitLab · Azure DevOps · Jenkins run the same 8 stages  →  every stage is a gate",
    '["pinned images", "workflow rules", "OIDC id_tokens"]': '["pinned deps", "least privilege", "OIDC identity"]',
    '["Maven verify", "JUnit evidence"]': '["Maven verify", "JUnit results"]',
    '["docker build", "Trivy image", "CycloneDX SBOM", "Cosign sign"]': '["build image", "Trivy image", "CycloneDX SBOM", "sign digest"]',
    '["cosign verify", "protected env"]': '["verify signature", "one approval"]',
    # Groovy comments (//) are greyed like YAML comments.
    "if (ch === \"#\" && (i === 0 || /\\s/.test(line[i - 1]))) return [line.slice(0, i), line.slice(i)];":
        "if (ch === \"#\" && (i === 0 || /\\s/.test(line[i - 1]))) return [line.slice(0, i), line.slice(i)];\n"
        "    if (ch === \"/\" && line[i + 1] === \"/\" && (i === 0 || /\\s/.test(line[i - 1]))) return [line.slice(0, i), line.slice(i)];",
}
for a, b in swaps.items():
    assert a in t, a
    t = t.replace(a, b)
t = t.replace("/*__CODE__*/", json.dumps(code)).replace("/*__STEPS__*/", json.dumps(S)).replace("/*__FILES__*/", json.dumps(FILES))
out = HERE / "walkthrough" / "index.html"
out.parent.mkdir(exist_ok=True)
out.write_text(t)
print(f"wrote {out}: {len(S)} steps ({sum(s['track']=='classic' for s in S)} classic, {sum(s['track']=='ai' for s in S)} AI)")
