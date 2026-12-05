# Candidate tables and shortlist export

Run `ariax help candidates` for flags and pagination options. Read with the engine's `outputs.md` and [interpretation](interpretation.md).

## View & eligibility nuances

- `final`: ranked final candidates. `all`: earlier available stages for BindCraft2 (aliases `final` for BindCraft v1.5 — complete attempted MPNN history is unavailable). `diagnostics`: BindCraft trajectories, BindCraft2 trajectory/refold records, or ESMFold2 ranking diagnostics (unsupported on PXDesign and BoltzGen).
- `--eligible` keeps only explicit `true` rows. **Do not use `--eligible` for PXDesign or BoltzGen**, where no universal eligibility flag exists (`ranking_eligible` is null); inspect native pass flags instead.
- For BindCraft2 diagnostics, `--structures-only` filters per bounded source window: `meta.total` is null while `overall_total` remains the scientific source count. Never display `0` for an unknown filtered total; follow non-null `next_cursor` explicitly even after an empty visible page.
- Missing structure paths do not establish that a model was never produced; deleted/missing files remain unavailable while metrics and sequences survive. Missing/nonfinite metrics stay null; `producer_scaled_pae` is not in Å.
- `meta.state`: `available` (completed with rows), `completed_empty` (valid empty table), `missing` (table absent), `incomplete` (not completed).
- On `cursor_stale` (exit `7`), restart pagination without the cursor; on HTTP `413` (oversized table or dense structure window), lower `--limit` or download the CSV via `ariax results`.
