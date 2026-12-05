# Run and restore project-local code

Use `base` (or a scientific container) to install or run project-local Python/git code in a Forge session.

## Source & environment layout

- Store durable source checkouts, lockfiles, and small configs under `/workspace/code/<repo>` (never commit secrets or huge git objects into `/workspace`; use shallow clones `--depth 1` and remove `.git` or pack bulky artifacts).
- Build disposable virtualenvs and package caches under `/scratch/venv` and `/scratch/pip-cache` (`PIP_CACHE_DIR=/scratch/pip-cache`, `UV_CACHE_DIR=/scratch/uv-cache`) so thousands of `.py`/`.so` files never bloat `/workspace` sync quotas.
- Pin exact upstream commit SHAs and dependency versions (`requirements.txt` / `uv.lock`) inside `/workspace/code/` so a resumed session can recreate `/scratch/venv` deterministically.
- On `ariax forge resume`, `/workspace` files are restored (or selectively hydrated via `--hydrate`), while `/scratch` starts empty — re-run your bootstrap command to rebuild `/scratch/venv` before invoking project scripts.
- Inside scientific containers (e.g., `boltz2`, `proteinmpnn`), inspect the container's existing Python/CUDA/PyTorch versions first and install pure-Python overlays with `--no-deps` or isolated `--target /scratch/pydeps` (`PYTHONPATH=/scratch/pydeps`) rather than downgrading container CUDA wheels.
- Follow **Scratch → Curate → Pack → Finish** ([Ariax Forge](../SKILL.md)) before ending compute.
