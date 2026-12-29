# Episode assets: same 8 gates, four engines

**By John Kayode-Abusi, cybersecurity practitioner · @SecureTechWithJKA**

These assets put the series format back on top of the four-platform comparison:
hub diagrams drawn one step at a time, real pipeline code, and simulated break-it logs.
The comparison files one level up (`../animation`, `../deck`) are unchanged.

| File | What it is |
|---|---|
| `deck/DevSecOps-Four-Platforms-Episode.pptx` | 38-slide episode deck: ONE classic and ONE AI "How DevSecOps Works" hub slide for all four platforms, one arrow per click, with a per-step strip that annotates GitHub / GitLab / Azure DevOps / Jenkins wherever they differ; for every stage, a comparison slide and a 2×2 slide of real code with the platform-only lines in light red; break-it logs; signing and cloud-login deep dives; recap |
| `hub/index.html` | Hub animation: one classic and one AI pipeline, 12 numbered steps each; under the caption, each step shows the four platforms' differences or "same on all four". URL options: `?lane=ai&paused&step=5` |
| `walkthrough/index.html` | Code walkthrough, 60 steps (38 classic, 22 AI): each stage on all four platforms, with the real file, highlighted range, stage-tracker inset and simulated logs |
| `spec.py` | One list of file ranges and highlights that drives both the walkthrough and the deck's code panels |
| `build_hub_unified.py` → `hub_unified.json` | Platform-neutral steps plus per-step platform annotations, on the shared Part 2 hub geometry |
| `build_snippets.py` → `snippets.json` | Deck-sized code snippets cut from the real files |
| `build_walkthrough.py` | Builds `walkthrough/index.html` |

Rebuild after editing any pipeline file:

```bash
python3 build_hub_unified.py && python3 build_snippets.py && python3 build_walkthrough.py
cd deck && node build_deck.js && python3 add_animations.py DevSecOps-Four-Platforms-Episode.pptx
```

The hub HTML embeds `hub_geometry.json`; re-inline it after regenerating (see the build notes in the main README).
All run logs on screen are simulated and labelled as such.
