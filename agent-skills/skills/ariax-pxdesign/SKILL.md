---
name: ariax-pxdesign
description: Configure and interpret hosted PXDesign Extended miniprotein-binder campaigns on Ariax with target sequences and format-specific residue registers.
---

# PXDesign on Ariax

Diffusion-based de novo **miniprotein binder** workflow running the full Extended pipeline: diffusion backbone generation → AF2-IG evaluation → Protenix evaluation → combined ranking (native Forge preview/custom presets are separate: [Forge PXDesign](../ariax-forge/tools/pxdesign.md)).

## Contract & residue registers

Start from `ariax schema pxdesign --example [multichain]`. Local CLI validation enforces `project_type: "miniprotein"`, top-level field placement (not inside `protocol_config`), GPU exclusions (`RTX6000PRO` & Blackwell), gapped-PDB rejection, crop/hotspot containment, and insertion-code rejection.

- **PDB vs mmCIF registers are NOT interchangeable:**
  - **PDB:** contiguous chains only; `hotspots_by_chain` and `crop_by_chain` use **PDB author residue numbers**.
  - **Direct mmCIF:** required for gapped structures; uses `label_asym_id` and 1-based `label_seq_id` (selected chains must have matching author and label IDs).
- **Full sequences:** always required even when `crop_by_chain` selects a domain (`sequence_by_chain` → polymer metadata → contiguous coordinates; never guess across gaps).
- **Bind Anywhere:** populate `hotspots_by_chain` with every observed residue in the effective crop.
- **Outputs:** Start with `output/results/<project-name>/summary.csv`; output chains may be deterministically relabeled (`A0`, `B0`, ...) with the binder last. Read [outputs](outputs.md) before shortlisting.
