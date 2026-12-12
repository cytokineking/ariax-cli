---
name: ariax-bindcraft2
description: Configure and interpret hosted Ariax BindCraft2 campaigns for proteins, peptides, cyclic peptides, VHH, scFv, Fab, ARP, homo-oligomers, multidomain, and multi-target binders.
---

# Ariax BindCraft2

Default hosted AF2-optimization + ProteinMPNN + refolding/filtering protocol, powered by Ariax's CUDA-accelerated [TurboCraft2](https://github.com/cytokineking/TurboCraft2) fork (derived from BindCraft2 v1.0.4; [engine choice](../../core/engine-choice.md); native Forge runtime is separate: [Forge BindCraft2](../ariax-forge/tools/bindcraft2.md)). Managed campaigns always run with `fast_kernels` enabled (omitted from managed `protocol_config`). Start from `ariax schema bindcraft2 --example [TYPE]` and check `ariax schema bindcraft2 --json` for live `native_capabilities` (including `engine_version`, `engine_implementation`, and `vram_planner`).

## Modalities & input bundle nuances

Local CLI validation (`inputs`/`validate`/`submit`) enforces bundle filenames, author selectors, held-span lengths, `forced_targeting` incompatibilities, `aa_bias` syntax, and GPU policy. Non-obvious scientific setup rules:

- **Case-sensitive `protocol_config.modality` tokens:** `binder`, `large_binder`, `peptide`, `cyclic_peptide`, `VHH`, `scFv` (designs VH+VL without linker), `Fab`, `ARP` (`DARPin` legacy alias), `homo_oligomer`, `multidomain`; optional single-state modifiers `induced_fit` and `fold_switch`.
- **Multi-file bundles (`--input-dir`):** primary target `input.pdb` or `input.cif`; secondary targets may be PDB/mmCIF/FASTA (author numbering; whole-chain shorthands like `A` work on structured targets only). For folded homolog FASTA targets, set `advanced.crop_fasta_sequence: false` (default crops 10–40 aa IDR). Detargeting uses `objective: "detarget"` + `advanced.max_detarget_iptm_final` (`ariax schema bindcraft2 --example detarget`).
- **Scaffolds:** Custom scaffolds supply `scaffold_file` + `mutate_positions` (omit de novo `lengths`; `A50-55(5-8)` resizes, `!`/`-DESIGN` holds fixed, `+DESIGN` re-enables). For bundled VHH, omit `binder` to inherit defaults; supplying `mutate_positions` replaces it (plain spans = editable paratope, `*` = editable framework; paratope-only edits may require `advanced.weights_binder_intra_coldspot: 0`).
- **Properties & v1.0.4 `advanced` controls:** Canonical optional properties are `hard_target`, `large_complex`, `disulfide_staple`, `forced_targeting`, `humanize`, `mixed_topology`, `protease_stable`, `termini_accessible`, `termini_together` (prefer over deprecated `initial_guess`/`bigbang`). Preserve omitted vs `0` vs `false` distinctly. Submit only explicit `aa_bias` overrides (`0` exclude, `<1` discourage, `1` neutral, `>1` favor) so unset residues keep preset defaults (e.g., VHH `C=0, F=0.9, Y=0.9`). `save_*` flags default to `true`; `max_trajectories` caps attempts, not spend.

Read [outputs](outputs.md) for metric units, v1.0.4 conformational checks, and candidate views.
