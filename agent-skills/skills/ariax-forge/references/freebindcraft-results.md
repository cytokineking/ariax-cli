# FreeBindCraft filters, backends and results

Use this reference to interpret FreeBindCraft acceptance, `.campaign_state.json`, ranking, and 3-engine metric provenance for pinned upstream `cytokineking/FreeBindCraft` v2.2.0 commit `6764dffcd9bcd7116eb5a9f2747da7a6cd9fa00c` (`LicenseRef-AriaxBio-SAL-1.0`). Read it alongside the [native guide](../tools/freebindcraft.md) and [shared interpretation guide](../../../core/interpretation.md).

Under `--backend tmol` (recommended Ariax Forge default), GPU `tmol` runs `beta2016` FastRelax relaxation and energy/H-bond/buried-unsat-H-bond scoring (optionally pairing `--trajectory-relax-backend omm-cuda` for GPU AMBER pre-MPNN trajectory relaxation while preserving `tmol` `beta2016` MPNN scoring); under legacy `--backend openmm` / `--no-pyrosetta`, OpenMM runs CUDA relaxation. Across both PyRosetta-free routes, relaxation/scoring failures stop the command rather than presenting unrelaxed structures as success. Under `--backend pyrosetta`, licensed PyRosetta (`2026.29`) runs FastRelax and native InterfaceAnalyzer.

## Counts, campaign state and ranking

`trajectory_stats.csv` records trajectory identity, seed, sequence, length, hotspot, and scores. `mpnn_design_stats.csv` includes redesigned candidates with average and per-model metrics. Read rejection reasons from `failure_csv.csv` and `rejected_mpnn_full_stats.csv` when produced. Under multi-GPU coordination, workers append to CSV tables under POSIX `flock` locks, and the single coordinator owns final ranking, `Accepted/Ranked/`, `final_design_stats.csv`, and `.campaign_state.json`. `--finalize-only` can rerun that single-owner finalization over saved outputs without starting new trajectories.

Inspect `.campaign_state.json` to distinguish goal completion from exhaustion:

- **`stop_reason: "goal_reached"` (`exhausted: false`):** the campaign met `number_of_final_designs`.
- **Exhaustion (`exhausted: true`):** the campaign stopped cleanly at a budget or rate guard (`stop_reason` is `"max_trajectories_reached"`, `"max_attempts_reached"`, or `"low_acceptance_rate"`). Partial or zero acceptance with a header-only `final_design_stats.csv` is an expected completed scientific outcome, not an execution failure or proof that the target is undesignable.

`Accepted/*.pdb` contains selected accepted complex models; native reranking populates `Accepted/Ranked/` and `final_design_stats.csv`. Join each accepted filename's stem before `_modelN` to CSV `Design`, `Sequence`, length, and selected model. Ranked filenames add a rank prefix. Check the structure's binder sequence against its CSV/FASTA, target sequence, and remodeled register. Native target chain A can concatenate source chains; retain the original-to-modeled map. Default cleanup may remove unrelaxed or monomer files, and FASTA/PAE retention depends on configuration.

Default ranking (`--rank-by i_pTM`) descends by `Average_i_pTM`; `--rank-by ipSAE` descends by `Average_ipSAE`. Ranking changes neither filters nor scientific acceptance. Native built-in ipSAE uses its own target-then-binder PAE calculation with default cutoff 10 Å; external ipSAE versions need separate comparison. CSV pLDDT follows ColabDesign's 0–1 scale. Keep PAE arrays (Å) separate from normalized summary CSV `pAE`/`i_pAE` or PDB B-factors.

## Filter evaluation gaps

Each scalar filter has `threshold` and `higher`. `true` sets a lower bound, `false` an upper bound; equality passes. A `null` threshold disables the test. Native `check_filters` skips unknown labels and missing/`None` values. For `InterfaceAAs` dictionaries it also skips missing amino-acid entries. Floating `NaN` compares false in either direction and can pass. Infinity is not rejected as nonfinite and can pass a one-sided threshold.

Before interpreting acceptance, match every enabled filter to an emitted column, require a finite numeric value in the right units, and distinguish computed metrics from fixed placeholders below. Report unevaluated or placeholder criteria as unavailable. Clearing final filters still leaves early native trajectory confidence, contact, and clash gates active.

## 3-engine metric provenance (`tmol`, `openmm`, `pyrosetta`)

The table lists native CSV suffixes (with `Average_` or `<N>_` prefixes). Placeholder values are chosen by the upstream scorer so uncomputed terms do not falsely reject designs:

| CSV metric suffix | `tmol` (Forge default) | `openmm` (`--no-pyrosetta`) | `pyrosetta` (licensed `2026.29`) |
| --- | --- | --- | --- |
| `Binder_Energy_Score` | Computed (`tmol` chain-B energy) | Placeholder `-1` | Computed (Rosetta TotalEnergyMetric, REU) |
| `dG` | Computed (`tmol` separated interface energy) | Placeholder `-10` | Computed (InterfaceAnalyzer separated `dG`, REU) |
| `dG/dSASA` | Computed (`(dG / dSASA) * 100`) | Placeholder `0` | Computed (`(dG / dSASA) * 100`) |
| `n_InterfaceHbonds` | Computed (`tmol` interface H-bond count) | Placeholder `5` | Computed (Rosetta interface H-bond count) |
| `InterfaceHbondsPercentage` | Computed (`tmol` interface H-bond %) | Placeholder `60` | Computed (Rosetta interface H-bond %) |
| `PackStat` | **Blank / `None` (uncomputed)** | **Placeholder `0.65`** | Computed (Rosetta PackStat; unseeded, can vary on rescoring) |
| `n_InterfaceUnsatHbonds` | Computed (`tmol` buried unsatisfied H-bonds) | **Placeholder `1`** | Computed (Rosetta buried unsatisfied H-bonds) |
| `InterfaceUnsatHbondsPercentage` | Computed (`tmol` unsatisfied H-bond %) | **Placeholder `0`** (0.0%) | Computed (Rosetta unsatisfied H-bond %) |

Key provenance rules:

- Under **`tmol`**, energy, interface H-bond, and buried unsatisfied H-bond metrics are real GPU `tmol` calculations, leaving only `PackStat` uncomputed (blank/`None`). `tmol` energies are model-dependent scores, not numerically interchangeable with PyRosetta REU or experimental binding free energy.
- Under **`openmm`**, all eight columns above are fixed placeholders; OpenMM CUDA relaxation does not convert them into measured scores.
- Under **`pyrosetta`**, all eight columns are computed natively; Rosetta energy units are not experimental binding free energy.
- Check exact emitted spelling against the CSV header. `ShapeComplementarity` is calculated by the bundled executable when it succeeds; the scorer falls back to `0.70` when unavailable or on error (retain log evidence). Missing DSSP can trigger secondary-structure substitutes. SASA, hydrophobicity, and interface residue counts use separate geometric methods.
- When running `freebindcraft-refold`, pass `--backend {pyrosetta,tmol,openmm}` matching the campaign's scoring backend; refolding a rejection never changes the original acceptance decision.

For the unchanged PD-L1 examples, the packaged checker checks saved native-array/PDB correspondence and available MPNN captures. For a different target or configuration, verify actual sequences, chain/register map, `.campaign_state.json`, native arrays, metric provenance, and original filter decisions.

Preserve effective filters, scoring backend, `.campaign_state.json`, native logs, raw CSVs, sequence, and structure stage with a shortlist. Review interface geometry and target context before choosing experimental candidates. Follow the [project file and recovery workflow](../outputs.md); recover missing saved artifacts without automatically replaying design.

Sources: [alternative/tmol scorers](https://github.com/cytokineking/FreeBindCraft/blob/6764dffcd9bcd7116eb5a9f2747da7a6cd9fa00c/functions/pr_alternative_utils.py), [filter/ranking code](https://github.com/cytokineking/FreeBindCraft/blob/6764dffcd9bcd7116eb5a9f2747da7a6cd9fa00c/functions/generic_utils.py).
