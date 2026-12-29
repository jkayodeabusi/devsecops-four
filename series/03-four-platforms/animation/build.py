#!/usr/bin/env python3
"""Inline comparison.json into template.html -> index.html (one self-contained page)."""
import json
import pathlib

here = pathlib.Path(__file__).resolve().parent
data = json.loads((here.parent / "comparison" / "comparison.json").read_text())
html = (here / "template.html").read_text().replace("__DATA__", json.dumps(data, ensure_ascii=False))
(here / "index.html").write_text(html)
print("animation/index.html written")
