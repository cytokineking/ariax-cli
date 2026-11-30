# Forge FreeBindCraft binder design

FreeBindCraft designs de novo protein binders with AlphaFold2-guided
hallucination, ProteinMPNN sequence redesign, held-out refolding, structural
relaxation, and interface scoring. This guide targets upstream
`cytokineking/FreeBindCraft` commit `c6b9adbb02df7090c031886f3b35224d0c649e37`
(`Elastic-2.0`, Python 3.12, CUDA 12.9, JAX 0.11.2, OpenMM 8.6.1, GPU `tmol`,
and optional licensed PyRosetta `2026.29`). Use the miniprotein or
linear-peptide profile for the intended binder format. The
[managed BindCraft protocol](../../ariax-bindcraft/SKILL.md) has a separate
project lifecycle, schema and results.

For target setup, caching and multi-GPU flags, read
[target preparation and budgets](../references/freebindcraft-inputs.md)
(`freebindcraft-inputs`). For 3-engine metric provenance, placeholders,
`.campaign_state.json`, and ranking, read
[filters, backends and results](../references/freebindcraft-results.md)
(`freebindcraft-results`). Read references with
`ariax skills forge --reference ID --read --json`. The
[shared interpretation guide](../../../core/interpretation.md) covers structure
stages and fair comparisons.

Read this guide with `ariax skills forge --reference freebindcraft --read --json`
(alias `ariax-forge`). Set `SESSION` to an authorized session's UUID. Forge
passes native argv after `--` unchanged; include an explicit shell when needed.
Run scientific workloads on the remote GPU session.

## Readiness, assets and scoring backends

For a session with FreeBindCraft in its deployed catalog:

```sh
ariax forge tools add "$SESSION" --tools freebindcraft --priority freebindcraft --json
ariax forge tools wait "$SESSION" freebindcraft --wait-timeout 1800 --json
```

Require host `available` and `freebindcraft` ready. The shared `alphafold2`
asset mounts read-only at `/models/alphafold2`, with its LICENSE and native
ordinary, pTM and multimer_v3 NPZ files; set `af_params_dir` to this mount.
Soluble MPNN weights are packaged inside the image. JAX requires CUDA; the
image sets `OPENMM_PLATFORM_ORDER=CUDA`. Cache writes use `/scratch`, and
credentials stay outside workloads.

Native upstream CLI semantics are preserved (`--no-pyrosetta` maps to
`--backend openmm`, and `--trajectory-cache` is opt-in unless set in
`--advanced` JSON or on the CLI). For Ariax Forge runs, pass
`--backend tmol --trajectory-cache` as the primary recommended default:

| Backend | Native CLI flag | Requirements and metric provenance |
| --- | --- | --- |
| `tmol` (recommended Forge default) | `--backend tmol` (pair with `--trajectory-cache`) | PyRosetta-free GPU `tmol` (`beta2016`) FastRelax relaxation plus GPU `tmol` energy/H-bond scoring. Computes real `Binder_Energy_Score`, separated `dG`, `dG/dSASA`, `n_InterfaceHbonds` and `InterfaceHbondsPercentage`; only `PackStat` (`0.65`), `n_InterfaceUnsatHbonds` (`1`) and `InterfaceUnsatHbondsPercentage` (`0.0%`) remain fixed placeholders. Energies are not numerically interchangeable with PyRosetta REU. |
| `openmm` (legacy PyRosetta-free) | `--backend openmm` (or legacy `--no-pyrosetta`) | Performs OpenMM CUDA relaxation and alternative scoring; all eight Rosetta-specific energy, H-bond and PackStat columns carry fixed placeholders. |
| `pyrosetta` (licensed optional) | `--backend pyrosetta` (upstream default if omitted) | Requires separately authorized PyRosetta `2026.29` mounted at `/models/pyrosetta/python/pyrosetta` and user confirmation of Rosetta license terms. Runs native FastRelax and full InterfaceAnalyzer scoring; absence or init failure stops the command. |

Require the deployed catalog to supply the selected backend and its assets.
Retain the FreeBindCraft `Elastic-2.0` LICENSE, `tmol` notices, ColabDesign
Beer-ware notice, and installed dependency notices. PyRosetta native-use
authorization does not grant redistribution rights.

The catalog specifies CPU/disk minima; finite single-GPU examples run well with
8 CPUs/32 GiB RAM and held-out diagnostics with 24 CPUs/50 GiB RAM. GPU memory
requirements depend on target length, binder length, and worker concurrency
(`--workers-per-gpu`).

## Prepare inputs and finite examples

Establish the user's target construct, chains, hotspots, binder format,
attempt budget, and evaluation criteria before editing settings. Preserve
complete effective target, advanced, and filter JSON files. Use the preflight
workflow in [freebindcraft-inputs](../references/freebindcraft-inputs.md) for a
new target.

The [complete examples guide](examples/freebindcraft/complete/README.md)
documents the PD-L1 (`PDL1.pdb`, chain A residues 18–132, hotspot A56)
miniprotein (B80) and linear-peptide (B20) configurations. Complete upstream
advanced and filter presets also live inside the container under
`/opt/freebindcraft/settings_advanced/` and
`/opt/freebindcraft/settings_filters/`. Full QA fixture copies live in the CLI
source checkout under `test/fixtures/forge-qa/tools/examples/freebindcraft/`:

| Profile | Target settings (`settings-*.json`) | Advanced / filters | Binder |
| --- | --- | --- | --- |
| Miniprotein | `settings-miniprotein-tmol.json` (or `-openmm` / `-pyrosetta`) | `advanced-miniprotein.json` / `filters-miniprotein.json` | B80 |
| Linear peptide | `settings-peptide-tmol.json` (or `-openmm` / `-pyrosetta`) | `advanced-peptide.json` / `filters-peptide.json` | B20 |

Place `"trajectory_cache": true` in `--advanced` JSON (or pass
`--trajectory-cache` on the CLI) — **never** place `trajectory_cache` inside
target `settings-*.json`. Miniprotein settings use the four-stage optimizer
(75/45/5/15 iterations), sampled multimer-v3 models 1–5, design recycle 1,
held-out pTM models 1–2 with validation recycle 3, and soluble MPNN `v_48_020`
batch 20/cap 2. Peptide settings use three stages (75/45/5), MPNN batch 10/cap
2, initial guess, and native peptide losses/filters. Each finite example bounds
search to two trajectories (`max_trajectories: 2`) and an accepted goal of one.
An accepted goal alone does not bound attempts: retain explicit attempt caps
and session duration.

Stage the target PDB and complete JSONs (set `EXAMPLES` to your prepared local
directory or source checkout's
`test/fixtures/forge-qa/tools/examples/freebindcraft`):

```sh
ariax forge inputs add "$SESSION" --file "$EXAMPLES/PDL1.pdb" --path freebindcraft/PDL1.pdb --json
for FILE in settings-miniprotein-tmol.json advanced-miniprotein.json filters-miniprotein.json; do
  ariax forge inputs add "$SESSION" --file "$EXAMPLES/complete/$FILE" --path "freebindcraft/complete/$FILE" --json
done
ariax forge inputs list "$SESSION" --json
```

Record each input ID and require every path ready; observe imports with
`ariax forge inputs status "$SESSION" "$INPUT_ID" --json`. Inputs are
read-only. Settings use absolute paths and write distinct directories under
`/workspace/complete/` (or `/scratch/` for larger campaigns). A changed run
needs a fresh `design_path`, a new staged settings path, and a new command.

## Run, caching, ranking and multi-GPU

`freebindcraft` is a PATH shim that execs native `bindcraft.py`. Native
arguments follow `--`. Recommended Ariax Forge invocation (`tmol` + AF2
trajectory caching):

```sh
ariax forge run "$SESSION" --tool freebindcraft --gpus 0 --wait-ready --wait --wait-timeout 3600 --timeout-seconds 3600 --json -- freebindcraft --settings /inputs/freebindcraft/complete/settings-miniprotein-tmol.json --advanced /inputs/freebindcraft/complete/advanced-miniprotein.json --filters /inputs/freebindcraft/complete/filters-miniprotein.json --backend tmol --trajectory-cache --rank-by i_pTM --no-plots --no-animations --verbose
```

Set `DESIGN_COMMAND_ID` to the returned ID. For linear peptides, stage the
matching peptide files. For legacy OpenMM, pass `--backend openmm` (or
`--no-pyrosetta`). For authorized PyRosetta, stage the matching PyRosetta
settings and pass `--backend pyrosetta`.

Key native CLI controls:

- **Scoring:** `--backend {tmol,openmm,pyrosetta}` (`--no-pyrosetta` selects `openmm`).
- **AF2 trajectory caching:** `--trajectory-cache` / `--no-trajectory-cache` reuses compiled AF2 graphs across designs of the same length, tuned by `--attempts-per-length N` (default `5`) and `--accepted-per-length N` (default `1`).
- **Budget, seed & ranking:** `--max-attempts N` caps total attempts; `--seed N` sets an explicit deterministic base seed; `--rank-by {i_pTM,ipSAE}` selects `Average_i_pTM` (default) or `Average_ipSAE` without changing acceptance filters.
- **BindCraft2-style multi-GPU coordination:** `--auto-multi-gpu` / `--no-auto-multi-gpu`, `--gpu-ids 0,1,...`, `--design-workers N`, `--workers-per-gpu N`, `--max-workers-per-gpu N`, and `--worker-launch-stagger SEC`. One coordinator spawns per-GPU workers, serializes CSV writes with POSIX `flock`, and owns final ranking and `.campaign_state.json`.
- **Finalize only:** `--finalize-only` reruns single-owner final ranking and `.campaign_state.json` generation over existing outputs without launching new trajectories.

Multi-GPU example on a 2-GPU session (pass matching `--gpus` to Forge):

```sh
ariax forge run "$SESSION" --tool freebindcraft --gpus 0,1 --wait-ready --wait --wait-timeout 3600 --timeout-seconds 3600 --json -- freebindcraft --settings /inputs/freebindcraft/complete/settings-miniprotein-tmol.json --advanced /inputs/freebindcraft/complete/advanced-miniprotein.json --filters /inputs/freebindcraft/complete/filters-miniprotein.json --backend tmol --trajectory-cache --attempts-per-length 5 --accepted-per-length 1 --auto-multi-gpu --gpu-ids 0,1 --workers-per-gpu 1 --worker-launch-stagger 15 --no-plots --no-animations --verbose
```

Rejected trajectories count against attempt budgets. Relaxation/repacking
failures stop the command rather than passing unrelaxed structures as success.
Require `succeeded` before dependent checks. A `watch` timeout ends local
polling while remote work continues; inspect the same command ID and logs after
a lost acknowledgment, or recover with `--command-id` and identical fields. Do
not automatically replay design or substitute CPU execution after a GPU failure.

## Check native outputs and campaign state

Set `RUN_DIR` to the settings' `design_path`, e.g.
`/workspace/complete/miniprotein-tmol`. Read identities from the CSVs rather
than guessing filenames. Depending on reached stages, outputs include:

```text
.campaign_state.json
trajectory_stats.csv
mpnn_design_stats.csv
final_design_stats.csv
failure_csv.csv
rejected_mpnn_full_stats.csv
Trajectory/<trajectory>.pdb
Trajectory/Relaxed/<trajectory>.pdb
MPNN/<design>_modelN.pdb
MPNN/Relaxed/<design>_modelN.pdb
MPNN/Binder/<design>_modelN.pdb
MPNN/Sequences/<design>.fasta
Accepted/<design>_modelN.pdb
Accepted/Ranked/<native ranked name>.pdb
.../NativeArrays/*.native.npz
.../NativeMPNN/*.mpnn.npz
```

Inspect `.campaign_state.json` to separate `stop_reason: "goal_reached"`
(`exhausted: false`) from clean budget/rate exhaustion (`exhausted: true` with
`stop_reason` `"max_trajectories_reached"`, `"max_attempts_reached"`, or
`"low_acceptance_rate"`). Exhaustion or an exit-zero run can leave zero or
partial accepted designs and a header-only `final_design_stats.csv`; reconcile
`.campaign_state.json`, CSVs, FASTA, target register, and accepted structures.
Run the native output checker:

```sh
ariax forge run "$SESSION" --tool freebindcraft --gpus 0 --wait-ready --wait --wait-timeout 180 --timeout-seconds 120 --json -- freebindcraft-check "$RUN_DIR"
```

Record the checker ID and require it to pass. Inspect command logs for
completed relaxation. The packaged PD-L1 fixture checker (`check.py`) expects
`/inputs/freebindcraft/PDL1.pdb`; use target-specific checks for other
constructs. File existence and computational acceptance do not prove binding;
never weaken filters merely to produce an accepted candidate.

Raw AF2 pLDDT uses 0–1 and raw PAE uses Å; CSV `pAE`/`i_pAE` are normalized
native summaries. Raw MPNN score is negative log likelihood over unfixed masked
residues (lower is better). `rejected_mpnn_full_stats.csv` carries zero
score/recovery placeholders; use raw `NativeMPNN` values for those fields.
Energy/H-bond/PackStat provenance depends on `--backend` (`tmol`, `openmm`, or
`pyrosetta`) — see the 3-engine table in
[freebindcraft-results](../references/freebindcraft-results.md). Neither `tmol`
scores nor PyRosetta REU are experimental binding free energies.

## Inspect a retained rejection

`freebindcraft-refold` re-evaluates one saved rejected candidate and its
matching trajectory in a fresh `DIAGNOSTIC_DIR` using the original target and
complete effective settings, advanced, and filter JSON. Pass `--backend`
(`tmol`, `openmm`, or authorized `pyrosetta`) matching the campaign's scoring
backend:

```sh
ariax forge run "$SESSION" --tool freebindcraft --gpus 0 --wait-ready --wait --wait-timeout 900 --timeout-seconds 900 --json -- freebindcraft-refold --campaign "$CAMPAIGN_DIR" --settings "$SETTINGS_PATH" --advanced "$ADVANCED_PATH" --filters "$FILTERS_PATH" --output "$DIAGNOSTIC_DIR" --recycles 3 --backend tmol
ariax forge run "$SESSION" --tool freebindcraft --gpus 0 --wait-ready --wait --wait-timeout 180 --timeout-seconds 120 --json -- freebindcraft-check "$DIAGNOSTIC_DIR" --diagnostic
```

This evaluates held-out models 1 and 2 with three recycles under `tmol`
(substitute `--backend openmm` or authorized `--backend pyrosetta` to match
that campaign). Refolding and relaxation after rejection do not alter the
original filter decision or promote a rejected candidate to accepted.

## Save, pack, download and restore results

For multi-trajectory campaigns, follow **Scratch → Curate → Pack → Finish**:
set `design_path` under `/scratch/freebindcraft-run/` so raw trajectories,
`NativeArrays/`, and `NativeMPNN/` stay on local NVMe, copy compact CSVs
(`final_design_stats.csv`, `trajectory_stats.csv`), `.campaign_state.json`, and
top accepted PDBs (≤10 MB) into `/workspace/results/`, pack the full raw tree
with `ariax forge pack "$SESSION" --src /scratch/freebindcraft-run --dest /workspace/archives/freebindcraft-run.tar.zst --wait --json`,
and finish the session.

After run/check commands are terminal, flush and finish (`PROJECT` is the
session's `project_id`):

```sh
ariax forge sync "$SESSION" --wait --wait-timeout 1800 --json
ariax forge files "$PROJECT" --path "$RUN_DIR" --json
ariax forge files "$PROJECT" --path "$RUN_DIR/Accepted" --json
ariax forge link "$PROJECT" "$RUN_DIR/final_design_stats.csv" --json
ariax forge link "$PROJECT" "$RUN_DIR/Accepted/$ACCEPTED_FILE" --json
ariax forge finish "$SESSION" --wait --json
```

Require flush state `saved` and `finish` with `release: "released"` and
`durability: "saved"`. Match `ACCEPTED_FILE` to the checked listing; if none
were accepted, link `.campaign_state.json` and the rejection tables instead.
Download checked results to an authorized `RESULT_DEST`:

```sh
ariax forge download "$PROJECT" "$RUN_DIR/final_design_stats.csv" --dest "$RESULT_DEST/freebindcraft-final.csv" --json
ariax forge download "$PROJECT" "$RUN_DIR/Accepted/$ACCEPTED_FILE" --dest "$RESULT_DEST/freebindcraft-complex.pdb" --json
```

Keep inputs, effective settings, `.campaign_state.json`, logs, failure tables,
`NativeArrays`, `NativeMPNN`, and original decisions (packed under
`/workspace/archives/` for bulk runs).

If the user clears a human hold with **Resume workspace**, inspect the project
and set `RESTORED_SESSION` to `active_session_id`; continue there without
starting another session or automatically replaying science. **Allow agent to
resume later** leaves compute stopped; await user direction. For a new CLI
resume, confirm no session is active, no hold blocks it, and cleanup completed;
set `REVISION` from `control.revision` and resume within budget:

```sh
ariax forge project "$PROJECT" --json
ariax forge resume "$PROJECT" --gpu L40S --tools freebindcraft --control-revision "$REVISION" --max-gpu-hours 1 --wait --json
```

Set `RESTORED_SESSION` from the response, inspect existing commands, and run
saved-output checks before finishing:

```sh
ariax forge run "$RESTORED_SESSION" --tool freebindcraft --gpus 0 --wait-ready --wait --wait-timeout 1800 --timeout-seconds 120 --json -- freebindcraft-check "$RUN_DIR"
ariax forge finish "$RESTORED_SESSION" --wait --json
```

Restoration recovers workspace and ready staged inputs without replaying
design. Read the [outputs reference](../outputs.md) for project-file and
recovery semantics.
