# Bounded campaign benchmark

Workflow pattern for combining saved candidate outputs with sequence/backbone QC (`design-qc`, Gemmi 0.7.3) and homology search (`mmseqs2-uniref90`, MMseqs2 `18-8cc5c` against `/models/mmseqs2-uniref90-2026-03`). See [methods](campaign-benchmark/methods.md) for denominator and measurement semantics and [campaign recipes](../references/campaign-recipes.md) for multi-stage orchestration.

## Hardware & resource requirements

- `mmseqs2-uniref90` requires **≥88 GiB total VRAM**: either a single ≥96 GB GPU (`RTX6000PRO`, `H200`, `B200`, `B300` with `--gpus 0`) or 2× L40S (`--gpus 0,1`). Single 32–80 GB GPUs are below the total VRAM floor.
- Recommended host allocation: ≥110 GiB RAM, 8 CPUs; Forge auto-reserves `base` (`106 GiB`) + `mmseqs2-uniref90` (`111 GiB`) + `design-qc` (`2 GiB`) disk (`--min-disk-gib` sets total disk if >100 GiB scratch is needed).

## QC & homology search settings

- **Backbone QC (`design-qc`):** checks exact sequence identity and finite `N`/`CA`/`C`/`O` coordinates across every selected residue; GLU-fraction review threshold `0.20`; pose agreement review rule `2.0 Å` target-aligned RMSD.
- **Homology search (`mmseqs2-uniref90`):** identity `0.30`, both-side coverage `0.80`, E-value `0.001`, `--max-seqs 300`, `--seq-id-mode 0` (omits greedy-best-hits). An empty hit table on a succeeded search means zero retained hits under those thresholds; failed searches have unavailable hit counts. Technical QC/search metrics do not measure antigen binding or experimental developability.
- Follow **Scratch → Curate → Pack → Finish** ([outputs](../outputs.md)): run raw MMseqs2 scratch under `/scratch/`, keep compact TSV/JSON reports in `/workspace/results/`, and archive bulk outputs with `ariax forge pack`.
