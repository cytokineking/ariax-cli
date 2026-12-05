# BoltzGen candidate evidence

Read with [candidates](../../core/candidates.md) and [interpretation](../../core/interpretation.md).

- **Views:** `final` reads `output/final_ranked_designs-<newest>/final_designs_metrics_<budget>.csv` (diversity-selected subset); `all` reads `all_designs_metrics.csv`.
- **Rank vs pass:** `final_rank` is native **quality rank** even in diversity-selected order. `pass_filters` / `pass_<feature>_filter` can be `false` on selected rows (diversity-selected ≠ passed). `ranking_eligible` is null — **do not use `--eligible` as a BoltzGen filter**. `quality_score` is pool-relative, not comparable across campaigns.
- **Structures:** `final_<budget>_designs/rank<quality-rank>_<file_name>` prefers refolded complexes but can fall back to generated designs (role `diversity_selected_complex`). Confirm which stage coordinates came from; compare generated vs **complex-refolded** poses (binder-only refolds test fold only, not epitope) and inspect VHH CDR contacts separately.
