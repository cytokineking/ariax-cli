# Forge outputs, file operations, and resume

Read with [Ariax Forge](SKILL.md) and [shared interpretation](../../core/interpretation.md). For lost replies, holds, revisions, `files recover`, and recursive delete recovery, see [Forge recovery](references/recovery.md). Run `ariax help forge` for full flag syntax.

## Native result interpretation boundaries

Exit `0` can still contain failed items, missing samples, or zero passing designs. Report planned, attempted, completed, and accepted counts separately.

| Result family | Non-obvious interpretation boundary |
| --- | --- |
| AF2, Boltz-2, RF3, Protenix, Biohub ESMFold2, OpenDDE, OpenFold3 | Pair structure, confidence, token/atom map, model, seed, and rank from one attempt. pLDDT scales differ by writer; PAE axes can include atomized ligands and are directional. Plain AF2 monomer has no PAE/pTM. |
| Interface scores / ipSAE | Require an admitted predictor adapter and standard-protein residue map; missing/split tokens leave metrics unavailable. Keep directional scores distinct. |
| MPNN / FAMPNN / JMS / ESMC | Separate conditioning and units; **FAMPNN PDB B-factors store PSCE, not pLDDT**. JMS constituents cannot be substituted with ESMFold2/ESMC. |
| Foundry / Proteina-Complexa | Preserve fixed-atom misses and sentinel rewards. **RF3 `chain_ptm` at shipped source is mean chain pLDDT**. |
| BoltzGen / BindCraft2 / FreeBindCraft / RFantibody | Separate generation, sequence design, complex refold, binder-only refold, and selection. FreeBindCraft OpenMM energy columns are fixed placeholders. **RFantibody arrays use T/H/L while PDBs use H/L/T**. |
| Absolute stability / structure tools | `DG_AB` estimates full-complex stability; ensemble spread is model disagreement. Keep RMSD/TM-score, SASA, and energy metrics distinct. |

## Workspace files, packing, and resume invariants

- `/workspace` is durable (20 GiB/file, 1 TiB & 1M entries/project including paths omitted from `--hydrate`); `/scratch` is ephemeral local NVMe; `/inputs` is read-only and immutable per path once ready.
- `forge sync` flushes changed files but is **not** an atomic multi-file snapshot — stop writers first when coherence matters.
- `forge pack` skips symlinks/special files (which also blocks `--remove-src` so skipped entries are never deleted), verifies integrity, shards >`--max-shard-gib` (default 10 GiB), and writes `<dest>.manifest.json`.
- `forge link` points to the current path (not a pinned version); web 3D previews require uncompressed `.pdb`/`.cif`/`.mmcif` ≤10 MB.
- `forge finish --wait` separately reports `execution`, `drain`, `durability`, `release`, and `termination`. `forge resume` opens a new allocation with saved files (never replays commands; rebuild custom scratch envs per [custom code](references/custom-code.md)).
- Retained command logs cap at 256 KiB / 5000 lines — write complete traces to `/workspace` files when needed.
