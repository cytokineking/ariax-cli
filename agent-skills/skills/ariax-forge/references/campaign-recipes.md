# Forge campaign recipes and Adaptyv handoff

Multi-stage campaign workflows on Forge. Follow [Ariax Forge](../SKILL.md) for session creation (`--tools` declared up front, `--max-gpu-hours`, Scratch → Curate → Pack → Finish), [outputs](../outputs.md) for native boundaries, and [campaigns](../../../core/campaigns.md) + [interpretation](../../../core/interpretation.md) for sizing and review.

## Choose a native design route

Record target construct, biological assembly, epitope, residue register, gaps, glycans/cofactors, and assay objective before running compute. Verify shortlisted poses against the intact assembly (crops can expose artificial surfaces).

| Route | Use for | Key native constraints |
| --- | --- | --- |
| [BoltzGen](../tools/boltzgen.md) | All-atom binder generation + native inverse folding + complex/binder refolds | Match protocol checkpoints; use saved design masks for chain roles. |
| [FreeBindCraft](../tools/freebindcraft.md) | Target-conditioned binder optimization (`tmol` default, `openmm`, or licensed `pyrosetta`) | Supply complete settings/filters (`trajectory_cache` via `--advanced` JSON); PyRosetta requires its authorized mount/terms. |
| [RFantibody](../tools/rfantibody.md) | Paired VH/VL or VHH CDR backbone + MPNN + RF2 prediction | Uses `RFdiffusion_Ab` (not standalone RFdiffusion); preserve HLT annotations (arrays T/H/L vs PDB H/L/T). |
| [RFd4 antibody](../tools/rfd4-antibody.md) | VHH joint sequence + structure diffusion | Preserve framework, CDR, and hotspot mappings. |
| [Genie3](../tools/genie3.md) | Motif/target-conditioned scaffolding + CA-only MPNN + refolding | Preserve fixed-residue maps and native success criteria. |
| [Native PXDesign](../tools/pxdesign.md) | Diffusion pipeline with preview, extended, or custom presets | Inspect exact preset, MSA/template needs, and export rules. |
| [Native ESMFold2 pipeline](../tools/esmfold2-pipeline.md) | Experimental native inversion + Protenix validation | Bounded experimental scope; prefer managed `esmfold2-pipeline` for standard runs. |

AF3 is outside Ariax support. Check `ariax forge catalog --tool TOOL --model MODEL --mode MODE --json` for exact VRAM/RAM/disk floors and license terms (pin CPU affinity with `taskset -c 0-7` on wide guests for JAX workloads).

## Multi-stage workflow pattern

1. **Generate** candidates into `/scratch/<stage>/` with a single-session `--tools` list (e.g., `--tools boltzgen,protenix-models,interface-scores`).
2. **Orthogonal refolding:** Refold shortlisted candidates against the **full biological target** with an independent predictor (`boltz2`, `protenix-models`, `af2`, or `chai1`) preserving matched structure/PAE/pLDDT/token-map outputs.
3. **Unified interface & developability QC:** Run `interface-scores` (ipSAE, pDockQ, pDockQ2, LIS), `design-qc` (DSSP, DockQ), `antibody-qc` (IMGT numbering, CDR liabilities, BioPhi OASis humanness for VHH/Fv), and `mmseqs2` / `foldseek` (novelty/clustering).
4. **Curate & experimental handoff:** Export shortlisted sequences, target-aligned complexes, and per-stage provenance tables into `/workspace/results/`; pack `/scratch` with `ariax forge pack` and release via `ariax forge finish --wait`. For wet-lab synthesis/assay handoff, see [Adaptyv ordering](adaptyv-ordering.md) and [lab feedback](../tools/lab-feedback.md).
