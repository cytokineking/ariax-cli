---
name: ariax-esmfold2-pipeline
description: Configure and interpret hosted ESMFold2-pipeline binder campaigns for miniproteins, VHH nanobodies, or scFvs with Protenix v2 validation.
---

# ESMFold2-pipeline on Ariax

Hosted ESMFold2 sequence inversion + ESMFold2 critic refolding + mandatory Protenix v2 validation (with structural templates) and consensus ranking (native Forge runtime is separate: [Forge ESMFold2-pipeline](../ariax-forge/tools/esmfold2-pipeline.md)).

## Modalities, invariants & target prep

Start from `ariax schema esmfold2-pipeline --example [vhh|scfv|rcsb]`. Local CLI validation enforces `design_type` (`miniprotein`/`vhh`/`scfv`), ≥80 GB GPU policy, `target.source` rules, antibody-only `mosaic_cdr` controls, and mmCIF `auth_atom_id`/chain normalization.

- **Frameworks:** `binder.frameworks: "all"` or a live-schema-verified subset of bundled VHH (`caplacizumab`, `ozoralizumab_tnf`, `vobarilizumab_il6r` `_framework_vhh`) or 14 scFv (`*_framework_vhvl`) frameworks. `num_designs` is total across frameworks. Keep **scFv targets <400 aa** (scFv itself is ~300 aa).
- **Fixed invariants:** 150 optimization steps, critic tied to inversion model, mandatory template-conditioned Protenix v2 validation (in scFv mode, public MSA applies to target only), up to 100 copied top-ranked structure pairs.
- **Author numbering & full sequences:** `target.hotspots` (`["C:1-10"]`) and `target.crop` (`{"C": ["1-180", "190"]}`) use author numbers (no insertion codes). Full sequences are required across gaps (`protocol_config.target.sequences` → metadata → contiguous coords; never guess). Prefer `ariax inputs prepare --pdb ID` over raw RCSB to pin a checked snapshot.
- **Parser failure triage:** Immediate 0% failure with an `auth_atom_id`/atom-site error is an input parser mismatch — do not retry unchanged inputs or switch GPUs; re-prepare with the current CLI.

Read [outputs](outputs.md) before shortlisting (result roots: `esmfold2/`, `validation/protenix_v2/`, `ranked_results/`, `archives/`).
