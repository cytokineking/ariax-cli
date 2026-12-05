# BindCraft2 outputs and interpretation

Read with [candidates](../../core/candidates.md) and [interpretation](../../core/interpretation.md). Start with `ariax status PROJECT --json` (`data.budget.attempts_used`, `data.designs`, `data.records`).

## Counts & stage exits

- `attempted` (campaign attempts), `trajectories` (`1_Trajectories/!_Trajectories.csv`), `refolded` (`2_Refolded/!_Refolded.csv`), `accepted`/`ranked` (`3_Ranked/!_Ranked.csv`), `requested` (goal). One trajectory can yield multiple refolded rows; `attempt_limit_reached` with 0 accepted is a valid exhausted scientific result, not a transport failure or relaunch authorization.
- Native stage terminations (`screen`/`refine`/`anneal`/`harden`/`mutate`/`final`) precede final filters; an empty `final_filter_failures` list when 0 candidates reached refolding means filters were not evaluated, not that all passed.
- `optimization.state: "completed"` is normal completion (real exits report `"terminated"` + `terminated_stage`). `state: "missing"` for `final`/`refolded` tables is expected in an exhausted campaign where no trajectory reached that stage.

## Native CSVs, multi-target vectors & units

- Parse CSVs properly (quoted fields contain commas). Multi-target semicolon vectors align with `targets` in order; **negative weights are detargets — never average positive targets and detargets together**. `binder_sequences` is ordered (scFv has 2 variable-domain chains without a linker).
- `i_pDAE` (0–1, higher better), `i_pTM` (0–1), CSV mean `pLDDT` (0–1; PDB B-factors may be 0–100), normalized `i_pAE` (0–1, NOT Å).
- Report requested settings, resolved defaults, and per-trajectory `autotuned` adaptation separately; preserve legacy `initial_guess`/`bigbang` spellings on historical campaigns. Missing structures are distinct from rejection (`--structures-only` filters BindCraft2 diagnostics).

## v1.0.4 conformational metrics

Verify recorded engine metadata before applying to older campaigns:

| Metric | Meaning (v1.0.4) |
| --- | --- |
| `Binder_RMSD` | Unweighted free-to-bound binder RMSD (Å). Disabled as a gate by `induced_fit`/`fold_switch`. |
| `Induced_Fit_RMSD` | Confidence-weighted (`confidence_floor`, default `0.7`) free-to-bound RMSD (Å). |
| `Induced_Fit_Interface_RMSD` | Confidence-weighted binding-surface movement (Å) after core alignment; `induced_fit` gate ≥ 2 Å. |
| `Induced_Fit_TM` | Confidence-weighted free-to-bound TM-score (0–1; 1 = unchanged); `fold_switch` gates TM ≤ 0.85 and `Induced_Fit_RMSD` ≥ 1 Å. |

Insufficient confident support makes `Induced_Fit_*` unavailable (never `0`; `confidence_floor: 1` leaves zero support). `mutate_gate_draws` picks the lowest weighted-loss draw from 1–8 predictions (not an average or independent replication).
