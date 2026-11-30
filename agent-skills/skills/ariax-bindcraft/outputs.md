# BindCraft candidate evidence

See [candidate retrieval](../../core/candidates.md) for the common command and limits.
Use the shared [interpretation guide](../../core/interpretation.md) for confidence
scores, target-aligned pose comparisons, and biological objective checks.

- `--view final`: `output/final_design_stats.csv`, accepted designs reranked by the producer. `Design` is native identity; `Rank` is native rank. Acceptance implies eligibility for this accepted-design ranking.
- `--view all`: aliases `final`, using the same retained accepted-design rows, acceptance flags, ranks, and structures. It is not a complete history of attempted MPNN sequences. Use `diagnostics` for trajectories.
- `--view diagnostics`: `output/trajectory_stats.csv`. Trajectories and MPNN variants have different native design names. Trajectory statistics do not establish final acceptance.

Ariax retains `output/final_design_stats.csv`, `output/trajectory_stats.csv`, `output/mpnn_design_stats.csv`, `output/rejected_mpnn_full_stats.csv`, `output/failure_csv.csv`, PDBs under `output/Accepted/` (including `Ranked/`), and `output/Trajectory/Relaxed/`. Root compute logs are available through `ariax logs`. Animations, plots, rejected PDBs, and other intermediate files are not retained. Discover actual files with `ariax results`; absence of those intermediates is expected.

Metrics preserve names such as `Average_i_pTM`, `Average_ipSAE`, `Average_pLDDT`, `Average_i_pAE`, and `MPNN_score`; model-scaled PAE is not raw angstrom PAE. Ranking follows `rank_by` (`Average_i_pTM` by default, or `Average_ipSAE` when `rank_by: "ipSAE"`). The adapter does not reconstruct per-design filter failures from aggregate failure counters. Verified accepted structures use `output/Accepted/<Design>_model<N>.pdb`; trajectory structures use `output/Trajectory/Relaxed/<Design>.pdb` when present.

Check `bindcraft_campaign_state` (backed by native `.campaign_state.json`) to distinguish `stop_reason: "goal_reached"` (`exhausted: false`) from exhaustion (`exhausted: true` with `stop_reason` `"max_trajectories_reached"`, `"max_attempts_reached"`, or `"low_acceptance_rate"`). Exhaustion with zero or partial accepted designs is a completed scientific outcome, not an execution failure or proof that the target is undesignable. Multi-GPU Turbo runs coordinate workers under one coordinator with POSIX `flock`-locked CSVs and single-owner final ranking.

During a campaign, inspect trajectory complexes for hotspot engagement and
compare accepted sequence variants separately. One trajectory can yield two
accepted designs, so accepted designs per trajectory is a yield, not a success
probability, and the final accepted count can exceed the requested target. Review
zero acceptance after 25–40 trajectories using the [campaign guide](../../core/campaigns.md).

Interpret energy and interface columns by the recorded `scoring_backend`:

- **`tmol` (`use_pyrosetta: false`, default):** computes real `Binder_Energy_Score`, separated `dG`, `dG/dSASA`, `n_InterfaceHbonds`, and `InterfaceHbondsPercentage` via `tmol`; only `PackStat` (`0.65`), `n_InterfaceUnsatHbonds` (`1`), and `InterfaceUnsatHbondsPercentage` (`0.0%`) remain fixed placeholders. Do not rank on placeholders or compare `tmol` energies numerically to PyRosetta scores.
- **`openmm` (`use_pyrosetta: false`):** all eight energy, hydrogen-bond, and PackStat fields (`Binder_Energy_Score`, `dG`, `dG/dSASA`, `n_InterfaceHbonds`, `InterfaceHbondsPercentage`, `PackStat`, `n_InterfaceUnsatHbonds`, `InterfaceUnsatHbondsPercentage`) carry fixed placeholders.
- **`pyrosetta` (`use_pyrosetta: true`):** computes full native PyRosetta FastRelax/InterfaceAnalyzer metrics (Rosetta energy units, not experimental binding free energy).

Do not rank on placeholder fields or interpret constant placeholder values as
measured quality or a pipeline failure. Assess confidence and actual structures
within the selected scoring workflow; computational acceptance is not
experimental binding or stability.
