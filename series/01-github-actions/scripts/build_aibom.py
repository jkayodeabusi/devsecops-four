#!/usr/bin/env python3
"""AI-04: build a CycloneDX 1.6 AI bill of materials (ML-BOM) for app-ai.

Lists what ships with the AI service besides code:
  - model weights        -> component type "machine-learning-model", per-file SHA-256
  - datasets             -> component type "data"
  - prompts / guardrails -> component type "file", with SHA-256
  - agent tools and MCP servers -> "services", read from tools.yaml

Usage: python scripts/build_aibom.py --app app-ai --output aibom.cdx.json
Standard library only, so it runs before any dependency is installed.
"""
import argparse
import hashlib
import json
import pathlib
import uuid
from datetime import datetime, timezone


def sha256(path: pathlib.Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def files_under(root: pathlib.Path, patterns):
    if not root.exists():
        return []
    out = []
    for pattern in patterns:
        out.extend(p for p in root.rglob(pattern) if p.is_file())
    return sorted(set(out))


def file_component(path: pathlib.Path, base: pathlib.Path, ctype: str) -> dict:
    return {
        "type": ctype,
        "bom-ref": f"{ctype}:{path.relative_to(base)}",
        "name": str(path.relative_to(base)),
        "hashes": [{"alg": "SHA-256", "content": sha256(path)}],
    }


def read_tools(app: pathlib.Path) -> list:
    """tools.yaml is a simple list: '- name: x' / '  endpoint: y' lines.
    Parsed without PyYAML to keep this script dependency-free."""
    manifest = app / "tools.yaml"
    if not manifest.exists():
        return []
    services, current = [], None
    for raw in manifest.read_text().splitlines():
        line = raw.strip()
        if line.startswith("- name:"):
            current = {"name": line.split(":", 1)[1].strip(), "endpoints": []}
            services.append(current)
        elif line.startswith("endpoint:") and current is not None:
            current["endpoints"].append(line.split(":", 1)[1].strip())
    return services


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--app", default="app-ai")
    ap.add_argument("--output", default="aibom.cdx.json")
    args = ap.parse_args()
    app = pathlib.Path(args.app)

    components = []
    for model_dir in sorted(p for p in (app / "models").glob("*") if p.is_dir()):
        weights = files_under(model_dir, ["*.safetensors", "*.bin", "*.gguf", "*.onnx"])
        components.append({
            "type": "machine-learning-model",
            "bom-ref": f"model:{model_dir.name}",
            "name": model_dir.name,
            "components": [file_component(w, app, "file") for w in weights],
        })
    components += [file_component(p, app, "data")
                   for p in files_under(app / "data", ["*.csv", "*.jsonl", "*.parquet"])]
    components += [file_component(p, app, "file")
                   for p in files_under(app / "prompts", ["*"])
                   + files_under(app / "guardrails", ["*"])]

    bom = {
        "bomFormat": "CycloneDX",
        "specVersion": "1.6",
        "serialNumber": f"urn:uuid:{uuid.uuid4()}",
        "version": 1,
        "metadata": {
            "timestamp": datetime.now(timezone.utc).isoformat(timespec="seconds"),
            "component": {"type": "application", "name": app.name},
        },
        "components": components,
        "services": read_tools(app),
    }
    pathlib.Path(args.output).write_text(json.dumps(bom, indent=2))
    print(f"AIBOM: {len(components)} components, {len(bom['services'])} tools -> {args.output}")


if __name__ == "__main__":
    main()
