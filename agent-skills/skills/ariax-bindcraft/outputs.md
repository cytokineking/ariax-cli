# BindCraft candidate evidence

Read with [candidates](../../core/candidates.md) and [interpretation](../../core/interpretation.md).

- **Views:** `final` (and alias `all`) reads `output/final_design_stats.csv` (accepted designs only; complete attempted MPNN history is unavailable). `diagnostics` reads `output/trajectory_stats.csv` (distinct IDs; trajectories ≠ acceptance).
- **Retained files:** `final_design_stats.csv`, `trajectory_stats.csv`, `mpnn_design_stats.csv`, `rejected_mpnn_full_stats.csv`, `failure_csv.csv`, `output/Accepted/` (including `Ranked/`), `output/Trajectory/Relaxed/`. Rejected PDBs/animations are not retained.
- **Metrics & state:** `Average_i_pAE` is model-scaled (not raw Å). Ranking follows `rank_by` (`Average_i_pTM` or `Average_ipSAE`). One trajectory can yield 2 accepted designs (yield, not probability). Check `bindcraft_campaign_state` to distinguish `goal_reached` from exhaustion (`max_trajectories_reached`/`max_attempts_reached`/`low_acceptance_rate` — valid completed scientific outcome, not infra failure).
- **Scoring backend placeholder columns (never rank on placeholders):**
  - `tmol` (default): real `Binder_Energy_Score`, `dG`, `dG/dSASA`, `n_InterfaceHbonds`, `InterfaceHbondsPercentage`; **placeholders:** `PackStat` (`0.65`), `n_InterfaceUnsatHbonds` (`1`), `InterfaceUnsatHbondsPercentage` (`0.0%`). Not numerically interchangeable with PyRosetta.
  - `openmm`: **all eight** energy, H-bond, and PackStat columns are fixed placeholders.
  - `pyrosetta`: full native PyRosetta FastRelax/InterfaceAnalyzer metrics (REU, not experimental ΔG).
