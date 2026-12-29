#!/usr/bin/env python3
"""Register a signed model version in the GitLab Model Registry (AI-04).

GitLab's Model Registry is compatible with the MLflow client, so this script
uses the standard MLflow client. CI provides:
  MLFLOW_TRACKING_URI   = ${CI_API_V4_URL}/projects/${CI_PROJECT_ID}/ml/mlflow
  MLFLOW_TRACKING_TOKEN = project access token (Developer role)

The model version records the weight hashes, the signed image digest and a
gitlab.CI_JOB_ID tag, which links the version to its job, pipeline and MR.

Usage: python scripts/register_model.py --model-dir app-ai/models/agent-model \
           --image "$AI_REF" --aibom aibom.cdx.json
"""
import argparse
import hashlib
import os
import pathlib
import re

from mlflow import MlflowClient  # pinned with hashes in app-ai/requirements-ci.lock


def sha256(path: pathlib.Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def model_version(card: pathlib.Path) -> str:
    """Read 'Version: x.y.z' from MODEL_CARD.md; semantic versions only."""
    m = re.search(r"^Version:\s*(\d+\.\d+\.\d+)", card.read_text(), re.M)
    if not m:
        raise SystemExit("MODEL_CARD.md must contain 'Version: <semver>'")
    return m.group(1)


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--model-dir", required=True)
    ap.add_argument("--image", required=True, help="signed image reference by digest")
    ap.add_argument("--aibom", required=True)
    ap.add_argument("--name", default="agent-model")
    args = ap.parse_args()

    model_dir = pathlib.Path(args.model_dir)
    version = model_version(model_dir.parent.parent / "MODEL_CARD.md")
    client = MlflowClient()

    try:
        client.get_registered_model(args.name)
    except Exception:  # not registered yet
        client.create_registered_model(args.name, description="Agent model (see MODEL_CARD.md)")

    # GitLab sets the semantic version from the gitlab.version tag; without it
    # the registry auto-increments from the latest version.
    mv = client.create_model_version(
        args.name, source="", description=f"Image {args.image}",
        tags={"gitlab.version": version},
    )

    tags = {
        "image": args.image,
        "aibom_sha256": sha256(pathlib.Path(args.aibom)),
        "gitlab.CI_JOB_ID": os.environ.get("CI_JOB_ID", ""),
        "gitlab.CI_PIPELINE_URL": os.environ.get("CI_PIPELINE_URL", ""),
    }
    for f in sorted(p for p in model_dir.rglob("*") if p.is_file()):
        tags[f"sha256:{f.relative_to(model_dir)}"] = sha256(f)
    for k, v in tags.items():
        client.set_model_version_tag(args.name, mv.version, k, v)
    print(f"registered {args.name} {mv.version} with {len(tags)} tags")


if __name__ == "__main__":
    main()
