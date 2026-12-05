# PXDesign candidate evidence

Read with [candidates](../../core/candidates.md) and [interpretation](../../core/interpretation.md).

- **Views:** `final` reads `output/results/analysis/overall/filtered_summary.csv`; `all` reads `all_summary.csv`. Native identity is `(task, run, sample, sequence_index)` — rank is not a stable ID.
- **Padding & flags:** Selected rows can include **failed padding designs**; count `pass_af2`, `pass_ptx`, and `ptx_*`/`ptx_mini_*` flags separately from selected rows. `ranking_eligible` is null — do not use `--eligible`.
- **Units & poses:** `unscaled_i_pAE` / trimmed `af2_ipAE` are in Å; scaled `pAE` / `af2_pAE` are not. Final Protenix coordinates under `structures/ptx` may be rerun structures — do not relabel source-table scores as fresh evaluations. Align targets across diffusion, AF2-IG, and Protenix complexes (respecting `A0`/`B0` chain relabeling) and keep model disagreements visible.
