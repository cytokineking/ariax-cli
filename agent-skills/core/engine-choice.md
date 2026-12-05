# Choose an execution model and engine

Run `ariax discover --query "<goal>" --json` first (no auth required). Preserve an explicit user engine choice when supported; do not infer a large screen or Turbo from "find a good binder." Cross-engine scores are not interchangeable.

## 1. Managed vs. Forge

- **Managed first** for turnkey de novo binder design (`bindcraft2`, `boltzgen`, `pxdesign`, `esmfold2-pipeline`, `bindcraft-v1.5`): automatic provisioning, checkpointing, ranked artifacts, and teardown.
- **Forge** (`ariax forge`) for structure prediction (`boltz2`, `protenix-models`, `af2`, `chai1`, `mol1`), inverse folding (`proteinmpnn`/`solublempnn`/`ligandmpnn`/`abmpnn`/`fampnn`/`caliby`), stability/QC/scoring (`interface-scores`, `tmol`, `antibody-qc`, `design-qc`), search (`foldseek`, `mmseqs2`), native generators (`rfd4`, `rfd4-antibody`, `rfantibody`, `foundry`, `genie3`), or custom multi-stage pipelines.

## 2. Managed protocol nuances

| Protocol | Best fit | Key non-obvious constraints |
| --- | --- | --- |
| `bindcraft2` | Default for proteins, peptides, multi-target/detargeting, custom scaffolds | Author numbering; up to 8 targets (primary `input.pdb`/`input.cif`, secondary PDB/mmCIF/FASTA); AF2 + MPNN. |
| `boltzgen` | Default for VHH/nanobody CDRs, small-molecule targets, stapled helicons | Canonical 1-based (`label_seq_id` in mmCIF) `binding_rules`; `miniprotein-small-molecule` omits `--input`/`chains`. |
| `pxdesign` | Diffusion miniproteins with dual AF2-IG + Protenix validation | Miniprotein only; rejects gapped PDBs (use canonical mmCIF); excludes `RTX6000PRO` & Blackwell GPUs. |
| `esmfold2-pipeline` | ESMFold2 inversion + mandatory Protenix v2 validation; bundled VHH/scFv | Fixed 150 steps; ≥80 GB VRAM; keep scFv targets <400 aa. |
| `bindcraft-v1.5` | Classic AF2 hallucination (prefer `bindcraft2` for new work) | PDB only; single target; `tmol` default (`openmm` or licensed `pyrosetta` optional). |

Check `ariax pricing --json` and [campaign planning](campaigns.md) before allocating compute.
