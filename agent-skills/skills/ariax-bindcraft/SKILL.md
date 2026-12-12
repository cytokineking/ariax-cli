---
name: ariax-bindcraft
description: Configure and interpret Ariax BindCraft v1.5 campaigns for de novo miniprotein or linear alpha-helical peptide binders against a protein PDB.
---

# Ariax BindCraft v1.5

Classic AF2-hallucination + ProteinMPNN + structural-filtering workflow for `miniprotein` (`[31+, ...]`, default `[65, 150]`) or linear alpha-helical `peptide` (`[8, 30]`, default `[8, 25]`). Prefer `bindcraft2` for new campaigns ([engine choice](../../core/engine-choice.md)); native Forge runtime is separate ([FreeBindCraft](../ariax-forge/tools/freebindcraft.md)).

## Scientific setup & presets

Start from `ariax schema bindcraft-v1.5 --example` (local validation enforces `scoring_backend`/`use_pyrosetta` sync, `trajectory_cache` rules, and GPU policy).

- **Target sizing:** targets ≤150 aa fit any core GPU; 300–700 aa strongly prefer 80+ GB GPUs (`H100`/`RTX6000PRO`/`H200`/`B200`); trim targets >700 aa to the fold-preserving domain.
- **Scoring backends:**
  - `tmol` (`use_pyrosetta: false`, default): PyRosetta-free FreeBindCraft GPU `tmol` FastRelax + GPU `tmol` scoring (real `Binder_Energy_Score`, `dG`, `dG/dSASA`, H-bonds, and buried unsatisfied H-bonds; only `PackStat` is blank/`None`; not numerically comparable to PyRosetta).
  - `openmm` (`use_pyrosetta: false`): fast CUDA Amber99SB relaxation (`omm-cuda`, never stock Python OpenMM); all eight Rosetta energy/H-bond/PackStat columns are fixed placeholders.
  - `pyrosetta` (`use_pyrosetta: true`): licensed PyRosetta FastRelax — use only after user confirms Rosetta/PyRosetta license eligibility.
- **Presets:** Miniprotein filters (`default_filters`, `relaxed_filters`, `no_filters`) and 16 advanced variants (`default_4stage_multimer` or `betasheet_4stage_multimer` + optional `_mpnn`/`_flexible`/`_hardtarget`). Peptide filters (`peptide_filters`, `peptide_relaxed_filters`, `no_filters`) and advanced (`peptide_3stage_multimer[_mpnn][_flexible]`). Set `design_override: true` only for deliberate cross-family presets; do not silently weaken filters.
- **Target PDB:** PDB only (mmCIF rejected); author residue numbering (`A45`, `A45-50`, `A`). Include every chain whose occupancy constrains the binder; hotspots steer optimization without guaranteeing contact.
- **`num_designs`** is the accepted-design target (one trajectory can yield two accepted designs); campaigns also stop cleanly on exhaustion. Read [outputs](outputs.md) before shortlisting.
