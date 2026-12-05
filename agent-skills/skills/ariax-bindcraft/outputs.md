# BindCraft candidate evidence

Read with [candidates](../../core/candidates.md) and [interpretation](../../core/interpretation.md).

- **Views:** `final` (and alias `all`) reads `output/final_design_stats.csv` (accepted designs only; complete attempted MPNN history is unavailable). `diagnostics` reads `output/trajectory_stats.csv` (distinct IDs; trajectories ≠ acceptance).
- **Retained files:** `final_design_stats.csv`, `trajectory_stats.csv`, `mpnn_design_stats.csv`, `rejected_mpnn_full_stats.csv`, `failure_csv.csv`, `output/Accepted/` (including `Ranked/`), `output/Trajectory/Relaxed/`. Rejected PDBs/animations are not retained.
- **Metrics & state:** `Average_i_pAE` is model-scaled (not raw Å). Ranking follows `rank_by` (`Average_i_pTM` or `Average_ipSAE`). One trajectory can yield 2 accepted designs (yield, not probability). Check `bindcraft_campaign_state` to distinguish `goal_reached` from exhaustion (`max_trajectories_reached`/`max_attempts_reached`/`low_acceptance_rate` — valid completed scientific outcome, not infra failure).
- **Scoring backend physics columns (never rank on legacy placeholders):**
  - `tmol` (default): computes real `Binder_Energy_Score`, `dG`, `dG/dSASA`, `n_InterfaceHbonds`, `InterfaceHbondsPercentage`, `n_InterfaceUnsatHbonds`, and `InterfaceUnsatHbondsPercentage` on current runs (`PackStat` is not projected). Legacy pre-upgrade `tmol` rows carrying `PackStat=0.65` had fixed placeholder unsat H-bonds, which server candidate projection omits with a `meta.warnings` notice. `tmol` energies are not numerically interchangeable with PyRosetta REU.
  - `openmm` (and legacy runs with `use_pyrosetta: false` and no explicit `scoring_backend`): **all eight** Rosetta-derived energy, H-bond, and PackStat columns are fixed placeholders and omitted by candidate projection.
  - `pyrosetta`: full native PyRosetta FastRelax/InterfaceAnalyzer metrics (REU, not experimental ΔG).
