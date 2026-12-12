# FreeBindCraft target preparation

Use this reference to prepare a target, configuration JSONs, caching, and multi-GPU budgets for the [native FreeBindCraft workflow](../tools/freebindcraft.md). It describes pinned upstream `cytokineking/FreeBindCraft` v2.2.0 commit `6764dffcd9bcd7116eb5a9f2747da7a6cd9fa00c` (`LicenseRef-AriaxBio-SAL-1.0`, Python 3.12, CUDA 12.9, JAX 0.11.2, cuEquivariance 0.14.0, OpenMM 8.6.1, precompiled multi-arch `omm-relax`, GPU `tmol`, and optional licensed PyRosetta `2026.29`). Presets alone do not establish prediction quality or guarantee an accepted design.

## Target PDB and target settings JSON

Use a protein PDB with the target chains and biological context needed to constrain the epitope. Preserve original sequences, author chain/residue numbers, insertion codes, missing coordinates, and any deliberate crop or renumber map. A chain omitted from `chains` does not constrain the model. Hotspots require observed coordinates. Resolve alternate conformers and nonstandard residues deliberately; insertion-coded hotspots need a reviewed mapping before this conservative workflow can proceed.

Prepare complete target, advanced, and filter JSON files. The native loader reads dictionaries directly, so parsing JSON does not establish validity. For a selected chain A with observed author residue 56, the target settings JSON (`settings-*.json`) shape is:

```json
{
  "design_path": "/workspace/my-design/results",
  "binder_name": "target-binder",
  "starting_pdb": "/inputs/my-design/target.pdb",
  "chains": "A",
  "target_hotspot_residues": "A56",
  "lengths": [65, 100],
  "number_of_final_designs": 1
}
```

Keep target `settings-*.json` limited to target/campaign fields — **never** put `trajectory_cache` inside `settings-*.json`. Put `"trajectory_cache": true` in the `--advanced` JSON (or pass `--trajectory-cache` on the CLI).

Use two ordered integer lengths; the native loop samples the inclusive range. The interactive families use miniproteins of at least 31 residues and linear peptides of 8–30; preserve the user's intended binder format. Neither preset supplies cyclic or chemically modified peptide design.

Hotspots are optional (`""`). Prefer selected-chain author identifiers such as `A56,A60-62,B20`; they pass through to ColabDesign. Native single-chain settings can use an unqualified `56`, but the preflight helper requires explicit chains to avoid ambiguity on new inputs. A hotspot guides optimization and does not promise a contact in the result.

## Advanced presets, caching and scoring backends

Start from the complete presets inside the image:

| Family | Advanced file under `/opt/freebindcraft/` | Filter file under `/opt/freebindcraft/` |
| --- | --- | --- |
| Miniprotein | `settings_advanced/default_4stage_multimer.json` | `settings_filters/default_filters.json` |
| Linear peptide | `settings_advanced/peptide_3stage_multimer.json` | `settings_filters/peptide_filters.json` |

Copy the chosen files into a writable directory before editing. Set `af_params_dir` to `/models/alphafold2`, retain the image's soluble MPNN resources, and save the complete effective configuration.

- **Scoring backend (`--backend`):** Native upstream CLI semantics are preserved (`--no-pyrosetta` maps to `--backend openmm`; omitting both selects upstream's PyRosetta route). For Ariax Forge runs, select `--backend tmol` as the primary PyRosetta-free default (GPU `tmol` `beta2016` FastRelax relaxation and energy/H-bond/buried-unsat-H-bond scoring; optionally add `--trajectory-relax-backend omm-cuda` for GPU AMBER pre-MPNN trajectory relaxation). Use `--backend openmm` (or `--no-pyrosetta`) only when the legacy alternative scorer is explicitly wanted, and `--backend pyrosetta` only with the separately authorized PyRosetta `2026.29` asset and confirmed Rosetta license eligibility.
- **AF2 trajectory caching & fast kernels:** Enabled by default in v2.2.0 (`--trajectory-cache` or `"trajectory_cache": true` in `--advanced` JSON; disable with `--no-trajectory-cache`). When enabled, `--attempts-per-length` (default `5`) and `--accepted-per-length` (default `1`) control how many trajectories are reused per compiled binder length before sampling a new length. NVIDIA cuEquivariance `0.14.0` fast kernels and `val_scan` activate automatically on Ampere+ GPUs (disable with `--no-fast-kernels`).
- **Ranking and reproducibility:** `--rank-by {i_pTM,ipSAE}` selects `Average_i_pTM` (default) or `Average_ipSAE` for final ranking without altering filters. `--seed N` fixes an explicit base seed for trajectory sampling.
- **Alternative modes:** Alternative optimizers, trajectory-only mode, beta presets, and extras need separate workflow checks. An empty filter object disables final criteria; choose explicit acceptance criteria for the intended experiment.

## Attempt caps, exhaustion and multi-GPU coordination

`number_of_final_designs` sets the accepted-design goal. `num_seqs` requests MPNN proposals per passing trajectory, and `max_mpnn_sequences` caps accepted sequences per trajectory. Bound total work explicitly:

- `max_trajectories` (in `--advanced` JSON): positive integer bounding total trajectories including rejected trajectories (`false` leaves the bound open).
- `--max-attempts N` (CLI): caps total design attempts.
- `enable_rejection_check` / `acceptance_rate` / `start_monitoring` (in `--advanced` JSON): early-stop guard on low acceptance rate.

These caps are not spend or wall-clock limits; pair them with `--timeout-seconds` and session GPU-hour limits. When a cap triggers before `number_of_final_designs` is met, FreeBindCraft records exhaustion cleanly in `.campaign_state.json` (`exhausted: true`, `stop_reason`: `max_trajectories_reached`, `max_attempts_reached`, or `low_acceptance_rate`) rather than failing.

For multi-GPU Forge sessions (`--gpus 0,1,...`), FreeBindCraft provides BindCraft2-style single-coordinator multi-GPU flags:

- `--auto-multi-gpu` / `--no-auto-multi-gpu`: enable or suppress automatic multi-GPU worker launch.
- `--gpu-ids 0,1,...`: explicit GPU device list matching the session's `--gpus` allocation.
- `--design-workers N`, `--workers-per-gpu N`, `--max-workers-per-gpu N`: control concurrent worker count and VRAM footprint per GPU.
- `--worker-launch-stagger SEC`: stagger worker startup to smooth initial AF2/JAX compilation and memory spikes.
- `--finalize-only`: run single-owner final ranking and `.campaign_state.json` write over existing outputs without launching new workers.

Workers append CSV rows under POSIX `flock` locks while the single coordinator owns final ranking and `.campaign_state.json`.

## Preflight helper

Run the packaged [preflight helper](../scripts/freebindcraft-preflight.py) against staged target/settings on the remote VM. Upload the helper from its installed path, require all inputs ready, and invoke it through `base`:

```sh
ariax forge run "$SESSION" --tool base -- python3 /inputs/freebindcraft/preflight.py --settings /inputs/freebindcraft/target.json --pdb /inputs/freebindcraft/target.pdb --family miniprotein
```

Discover the helper's installed path as `data.references["freebindcraft-preflight"]` from `ariax skills forge --tool freebindcraft --json`. It checks finite standard PDB coordinates, unique single-character chains and residue/atom registers, CA presence, hotspot existence, the accepted-design count, and family lengths. It rejects alternate conformers, insertion codes, nonstandard residues in selected chains, and multiple models. It reads `--pdb` independently of `starting_pdb`; confirm both identify the same staged construct. It does not check atomic completeness, advanced/filter settings, or attempt caps, and does not run ColabDesign. See [scientific checks](science-checks.md) for a runnable synthetic example and limits, and the [Forge lifecycle](../SKILL.md) for input readiness and command monitoring.

Sources: [target/loop](https://github.com/cytokineking/FreeBindCraft/blob/6764dffcd9bcd7116eb5a9f2747da7a6cd9fa00c/bindcraft.py), [presets](https://github.com/cytokineking/FreeBindCraft/tree/6764dffcd9bcd7116eb5a9f2747da7a6cd9fa00c/settings_advanced).
