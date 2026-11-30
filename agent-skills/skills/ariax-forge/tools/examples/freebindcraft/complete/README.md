# FreeBindCraft finite native examples

Use these configurations as starting points for miniprotein or linear-peptide
design on pinned `cytokineking/FreeBindCraft` commit
`c6b9adbb02df7090c031886f3b35224d0c649e37` (`Elastic-2.0`). Read the
[FreeBindCraft guide](../../../freebindcraft.md) for staging, native CLI flags,
3-engine scoring backends (`tmol`, `openmm`, licensed `pyrosetta`), multi-GPU
coordination, and `.campaign_state.json` interpretation.

This packaged skill directory ships `README.md` only. Complete QA fixture
files (`PDL1.pdb`, `complete/*.json`, and `complete/check.py`) live in the
`ariax-cli` source checkout under
`test/fixtures/forge-qa/tools/examples/freebindcraft/`. When working from an
installed CLI without the source checkout, copy the complete upstream presets
inside the Forge container from `/opt/freebindcraft/settings_advanced/` and
`/opt/freebindcraft/settings_filters/`, set `"af_params_dir": "/models/alphafold2"`,
and write your own target `settings-*.json` alongside your target PDB.

## Finite PD-L1 profiles

The examples retain native family filters, set an accepted goal of one, enable
AF2 trajectory caching (`"trajectory_cache": true` in `advanced-*.json` —
**never** in target `settings-*.json`), and cap attempts at two trajectories
(`max_trajectories: 2`). They keep unrelaxed structures, binder monomers, and
MPNN FASTA when those stages run. Exhaustion or rejection can prevent later
stages and leave no accepted design (`exhausted: true` in
`.campaign_state.json`). These settings do not guarantee a useful binder or
define a scientific search budget for other targets.

Stage the PD-L1 structure (`PDL1.pdb`, chain A residues 18–132, hotspot A56)
as `/inputs/freebindcraft/PDL1.pdb`. Each family has matching `advanced-*.json`
and `filters-*.json` files:

| Family | Binder | Target settings (`complete/`) | Advanced / filters (`complete/`) | Soluble MPNN `v_48_020` proposals / cap |
| --- | --- | --- | --- | --- |
| Miniprotein | B80 | `settings-miniprotein-tmol.json` (or `-openmm` / `-pyrosetta`) | `advanced-miniprotein.json` / `filters-miniprotein.json` | 20 / 2 |
| Linear peptide | B20 | `settings-peptide-tmol.json` (or `-openmm` / `-pyrosetta`) | `advanced-peptide.json` / `filters-peptide.json` | 10 / 2 |

Each `settings-<family>-<backend>.json` writes a distinct directory under
`/workspace/complete/` (`miniprotein-tmol`, `peptide-tmol`, etc.). For Ariax
Forge runs, select `--backend tmol --trajectory-cache` as the primary
PyRosetta-free default (GPU `tmol` `beta2016` FastRelax relaxation + GPU `tmol`
energy/H-bond scoring). Use `--backend openmm` (or legacy `--no-pyrosetta`) only when the
legacy alternative scorer is explicitly needed; use `--backend pyrosetta` only
with the separately authorized PyRosetta `2026.29` mount and confirmed Rosetta
license eligibility. Preserve FreeBindCraft `Elastic-2.0`, `tmol`, and
dependency notices as described in the main guide.

## Stage and run (`tmol` default)

From the `ariax-cli` source checkout, set
`EXAMPLES=test/fixtures/forge-qa/tools/examples/freebindcraft` and stage the
PD-L1 target and miniprotein `tmol` files (every file below exists under
`$EXAMPLES`):

```sh
ariax forge inputs add "$SESSION" --file "$EXAMPLES/PDL1.pdb" --path freebindcraft/PDL1.pdb --json
for FILE in settings-miniprotein-tmol.json advanced-miniprotein.json filters-miniprotein.json; do
  ariax forge inputs add "$SESSION" --file "$EXAMPLES/complete/$FILE" --path "freebindcraft/complete/$FILE" --json
done
ariax forge inputs list "$SESSION" --json
ariax forge run "$SESSION" --tool freebindcraft --gpus 0 --wait-ready --wait --wait-timeout 3600 --timeout-seconds 3600 --json -- freebindcraft --settings /inputs/freebindcraft/complete/settings-miniprotein-tmol.json --advanced /inputs/freebindcraft/complete/advanced-miniprotein.json --filters /inputs/freebindcraft/complete/filters-miniprotein.json --backend tmol --trajectory-cache --rank-by i_pTM --no-plots --no-animations --verbose
```

## Check saved outputs

Set `RUN_DIR` to the selected settings file's `design_path` (for example
`/workspace/complete/miniprotein-tmol`). Run the container's native checker
shim `freebindcraft-check`, or stage `$EXAMPLES/complete/check.py` to
`/inputs/freebindcraft/complete/check.py` for the PD-L1 fixture check:

```sh
ariax forge inputs add "$SESSION" --file "$EXAMPLES/complete/check.py" --path freebindcraft/complete/check.py --json
ariax forge run "$SESSION" --tool freebindcraft --gpus 0 --wait-ready --wait --wait-timeout 180 --timeout-seconds 120 --json -- python3 /inputs/freebindcraft/complete/check.py "$RUN_DIR"
```

The PD-L1 checker requires `/inputs/freebindcraft/PDL1.pdb` and the tool's
Gemmi, NumPy, ColabDesign, and MPNN weights. It verifies native identities,
structure/array correspondence, and available MPNN captures without running
new AF2 design or prediction. It requires a complete `NativeArrays` export,
not an MPNN archive or an accepted design; a pass does not imply all stages
ran or a candidate passed scientific filters. Reconcile `.campaign_state.json`,
CSVs, and backend-specific metric provenance using the
[results reference](../../../../references/freebindcraft-results.md).

Use `--diagnostic` only for a separate `freebindcraft-refold --backend <backend>`
output directory (matching the campaign's `tmol`, `openmm`, or authorized
`pyrosetta` backend). Diagnostic refolding preserves the recorded unchanged
rejection decision and never promotes a candidate to accepted. Follow the
shared [project file and recovery workflow](../../../../outputs.md) to save or
recover results without automatically replaying design.
