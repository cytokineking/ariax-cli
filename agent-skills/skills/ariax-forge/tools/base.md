# Forge base workspace

`base` is a CPU container with `/bin/sh` and `python3`, always included in every Forge session (omit it from `--tools`). Use it for preprocessing, Python analysis, custom-code setup ([custom code](../references/custom-code.md)), and postprocessing without occupying GPUs (omit `--gpus` on `ariax forge run --tool base`).

Follow [Ariax Forge](../SKILL.md) for session creation, input staging (`/inputs/...`), `/scratch` → `/workspace/results` → `ariax forge pack` → `ariax forge finish --wait`.
