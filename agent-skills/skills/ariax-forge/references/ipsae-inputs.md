# Predictor adapters and matched inputs (standalone ipSAE)

Standalone `ipsae` (legacy; superseded by unified [`interface-scores`](../tools/interface-scores.md) for AF2, Boltz-2, Protenix, RF3, OpenDDE, and OpenFold3) runs vendored ipSAE v3 with Ariax's chain-index and partner-mask fixes. Supported inputs are AF2 JSON/PDB and standard-protein Boltz-2 NPZ/CIF only; AF3 and Chai-1 are unsupported.

| Adapter | Positional args (`ipsae ...`) | Confidence contract |
| --- | --- | --- |
| AF2 | `scores.json model.pdb PAE_CUTOFF DIST_CUTOFF` | JSON `pae`/`predicted_aligned_error` square N×N matrix (Å); `plddt` length-N vector (0–100). Optional `iptm`/`ptm` (`-1` if absent). |
| Boltz-2 (standard proteins) | `pae_<id>_model_<rank>.npz <id>_model_<rank>.cif PAE_CUTOFF DIST_CUTOFF` | NPZ `pae` (Å); companion `plddt_*.npz` (`plddt`, 0–1; native ×100); companion `confidence_*.json` (`pair_chains_iptm` keyed by string numeric chain indices). |

## Parser & handoff caveats

- **Sidecar path trap:** Boltz sidecar lookup replaces **every** `pae` substring in the full path with `plddt`/`confidence` — never place files under a directory whose name contains `pae`. Missing summary JSON leaves native ipTM as `0` (unavailable, not measured zero).
- **Minimal parser limits:** PDB parser uses fixed columns (ignores insertion codes, altlocs, MODEL boundaries); CIF parser splits whitespace and reads `label_asym_id`/`label_seq_id`. Residue representatives are `CA`/`C1` and distance representatives `CB`/Gly-`CA`/`C3` in exact matching order — missing `CB`, mixed ligands/PTMs, insertions, or missing residues break standard-protein tokenization.
- **Boltz-2 chain order:** Boltz maps sorted unique retained chain labels to numeric indices (`0, 1, ...`); nonalphabetical chains or dropped invalid chains mislabel imported pair ipTM. Always pair the matched quartet from one run/record/rank (rank suffix ≠ original sample index) and copy into a fresh writable `/workspace` directory because `ipsae` writes outputs beside the structure. Never substitute PDE, averaged PAE, or B-factors.
