#!/usr/bin/env python3
"""Cut deck-sized code snippets (max 10 lines, max 70 chars) from the real pipeline
files, using the same ranges as the walkthrough. Highlighted lines are prefixed '!'."""
import json
import pathlib

from spec import BREAK, FILES, SPEC, load, rng

HERE = pathlib.Path(__file__).resolve().parent
code = load()
MAXL, MAXC = 10, 70


def cut(file, start, end, hl):
    s, e = rng(code, file, start, end)
    idx = list(range(s, e + 1))
    hits = [i for i in idx if any(h in code[file][i] for h in hl)]
    if len(idx) > MAXL:
        first = max(s, hits[0] - 2)
        idx = list(range(first, min(e, first + MAXL - 1) + 1))
    lines = [code[file][i] for i in idx]
    pad = min((len(l) - len(l.lstrip()) for l in lines if l.strip()), default=0)
    out = []
    for i, l in zip(idx, lines):
        t = l[pad:].rstrip()
        if len(t) > MAXC:
            t = t[:MAXC - 1] + "…"
        out.append(("!" if i in hits else "") + t)
    return dict(file=FILES[file], start=idx[0] + 1, lines=out)


snip = {}
for (lane, stage, plat, file, start, end, hl, title, narr) in SPEC:
    snip[f"{lane}-{stage}-{plat}"] = dict(cut(file, start, end, hl), title=title)
for (plat, file, start, end, hl, log) in BREAK:
    snip[f"break-{plat}"] = dict(cut(file, start, end, hl), log=log)
(HERE / "snippets.json").write_text(json.dumps(snip, indent=1, ensure_ascii=False))
print(len(snip), "snippets; longest", max(len(v["lines"]) for v in snip.values()), "lines")
