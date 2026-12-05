---
name: ariax-forge
description: Operate Ariax Forge GPU/CPU sessions, discover native scientific tools, manage /scratch and /workspace hygiene, and finish work cleanly via the Ariax CLI.
---

# Ariax Forge

Use Forge for native scientific tools (prediction, inverse folding, scoring/QC, search, antibody/all-atom design) and custom multi-stage workflows ([engine choice](../../core/engine-choice.md); settings differ from managed protocols even for shared names). Keep one campaign in one Forge project (use `--gpu-count N` and `--gpus` in one session, or `resume` the same project after closure). Run `ariax help forge` or `ariax forge <subcmd> --help` for full flag syntax.

## 1. Discover & create

```sh
ariax forge catalog --tool TOOL --with-guide --json    # live resource floors + bundled guide
ariax forge create --name "workspace" --gpu L40S --allowed-gpus L40S,H100 --tools boltz2 --max-gpu-hours 4 --wait --json
ariax forge tools wait SESSION boltz2 --wait-timeout 1800 --json
```

- Creating or resuming starts paid compute; prep and idle time count against `--max-gpu-hours` (omitting it leaves the session open-ended).
- Declare **all** needed tools in `--tools` up front (`base` is always included; fixed-image sessions return `container_image_fixed` on `tools add` — finish and resume with the full tool list).
- Forge auto-reserves `base` (`106 GiB`) + tool image/weight/staging disk; `--min-disk-gib` sets **total** disk (tools + desired scratch + 2× restored files). Tools/weights are preinstalled; browse tools in the [tool index](tools/capabilities/matrix.md).

## 2. Stage inputs & run native commands

```sh
ariax forge inputs add SESSION --file ./target.yaml --path targets/target.yaml --wait-ready --json
ariax forge run SESSION --tool boltz2 --gpus 0 --wait-ready --input-ids INPUT_ID --wait -- boltz predict /inputs/targets/target.yaml --out_dir /scratch/run1
```

- Resumed projects keep prior `/inputs` remotely (`ariax forge files PROJECT --path /inputs`). Completed `/inputs` paths are immutable — upload updated files under a new `--path`.
- Multi-GPU sessions require explicit `--gpus` for GPU tools (CPU tools omit `--gpus`); never override `CUDA_VISIBLE_DEVICES` (`--gpus` isolates devices automatically). Use distinct output dirs for concurrent commands.
- Remote script failures exit with code `11` (`output_tail` in `error.details`). Exit `0` does not verify scientific validity — always inspect native outputs.

## 3. Scratch → Curate → Pack → Finish

A completed command does **not** close the session. Keep `/workspace` clean:

1. **Scratch:** Write bulk/raw intermediates to `/scratch/<run>/` (fast NVMe, never auto-synced).
2. **Curate:** Copy compact summaries (CSV/JSON) and top-N previews (uncompressed `.pdb`/`.cif` ≤10 MB) to `/workspace/results/`.
3. **Pack:** Archive bulk `/scratch` dirs into `/workspace/archives/` with `ariax forge pack SESSION --src /scratch/run1 --dest /workspace/archives/run1.tar.zst --wait --json`.
4. **Finish:** Drain, flush, and release compute cleanly with `ariax forge finish SESSION --wait --json`, then inspect `ariax forge summary PROJECT --json`.

Use `ariax forge close --force` only for emergency teardown (75s sync ceiling; may discard unsynced files or interrupt active commands).

**References:** [outputs & native boundaries](outputs.md) · [recovery & holds](references/recovery.md) · [campaign recipes](references/campaign-recipes.md) · [custom code](references/custom-code.md) · [Adaptyv ordering](references/adaptyv-ordering.md) · [OpenDDE v2](references/opendde-v2.md) · [storage](../../core/storage.md)
