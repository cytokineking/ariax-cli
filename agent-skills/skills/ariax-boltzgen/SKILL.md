---
name: ariax-boltzgen
description: Design VHH nanobodies, miniproteins, linear or cyclic peptides, stapled helicons, and small-molecule binders with hosted BoltzGen on Ariax.
---

# BoltzGen on Ariax

All-atom diffusion + inverse-folding + refolding/filtering protocol; default managed choice for VHH/nanobodies, small-molecule targets, and stapled helicons ([engine choice](../../core/engine-choice.md); native Forge BoltzGen is separate: [Forge BoltzGen](../ariax-forge/tools/boltzgen.md)).

## Setup & canonical `binding_rules`

Start from `ariax schema boltzgen --example [TYPE]` (`vhh`, `miniprotein`, `peptide`, `cyclic-peptide`, `helicon`, `small-molecule`, `smiles`). Local CLI validation enforces `project_type`, length ranges, `budget <= num_designs`, small-molecule `--input` omission, `_entity_poly_seq` presence, and `binding_rules` overlaps.

- **Not supported in managed BoltzGen:** arbitrary upstream YAML, Fab/whole-antibody design, protein redesign, nucleic-acid targets, or custom bond/secondary-structure constraints.
- **`num_designs` vs `budget`:** `num_designs` is generated volume; `budget` (`1..num_designs`) is the final quality+diversity selection size (not a dollar cap or guaranteed pass count).
- **`binding_rules` uses canonical 1-based sequence positions (NOT PDB author numbers):** `{id, binding?, not_binding?}` with commas, `..` inclusive ranges, or `all` (never `-` or chain prefixes inside masks).
  - **mmCIF:** `label_asym_id` + `label_seq_id` (avoid solvent chains; `_entity_poly_seq` required even without gaps).
  - **PDB:** first observed residue maps to canonical `1`; gapped PDBs require `SEQRES`.
- **Outputs:** `output/` holds intermediates, refolds, and `final_ranked_designs-*/final_<budget>_designs` (plus affinity analysis for small-molecule mode). Inverse-folded intermediate CIFs can carry zero-placeholder sidechains — inspect refolded or final-ranked complexes. Read [outputs](outputs.md) before shortlisting.
