# ESMFold2 candidate evidence

Read with [candidates](../../core/candidates.md) and [interpretation](../../core/interpretation.md).

- **Views:** `final` reads `ranked_results/combined_ranking.csv` (all ranking-eligible rows, not just the copied top-k); `all` reads `esmfold2/metrics_all.csv`; `diagnostics` reads `ranked_results/ranking_diagnostics.csv` (including excluded rows and reasons).
- **Stage vs final counts:** `esmfold2_progress.counts` reports `completed` (generation), `selected`, and `validated`. **Legacy `accepted_designs` reports completed validations, NOT final ranking-eligible designs** — use `final` candidates `meta.total` (never page length) for the final-eligible count.
- **Validation & ipSAE nuances:** Hosted Protenix v2 validation uses required structural templates (do not call it template-free/blind). `validation_ipSAE` is the best binder–target pair's native `max` (not union-of-protomers or directional min; `validation_ipSAE_min`/`max` hold extrema). Inspect ESMFold2 critic and Protenix complexes together for target-aligned pose agreement, and separate VHH/scFv CDR contacts from framework confidence.
- **Execution failures:** Zero designs after valid input can reflect a runtime/config error (check `ariax logs JOB_ID --list` + `--log-ref`), not scientific filter failure. Failed projects cannot be restarted.
