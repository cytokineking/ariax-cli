# Managed project lifecycle

Use with the selected protocol guide and `ariax schema PROTOCOL --json`. See `ariax help <command>` for flags and exit codes; local contract/GPU validation runs automatically in `inputs`, `validate`, and `submit`.

## 1. Prepare and validate

Start from `ariax schema PROTOCOL --example [TYPE]`, then prepare and validate the saved pair together (use `--input-dir` for multi-file BindCraft2 bundles):

```sh
ariax inputs inspect --input ./target.pdb -f job.json --json
ariax inputs prepare --input ./target.pdb -f job.json --output ./prepared --json
ariax validate -f ./prepared/job.json --input ./prepared/input.pdb --json
ariax submit -f ./prepared/job.json --input ./prepared/input.pdb --name my-run --wait
```

Never invent missing residues or guess numbering across gaps; ask the user for missing full sequences (`sequence_by_chain` for PXDesign, `protocol_config.target.sequences` for ESMFold2).

| Protocol | Residue register |
| --- | --- |
| BindCraft v1.5 | PDB author chain/residue IDs (PDB required) |
| BindCraft2 | Structure author chain/residue selectors (primary `input.pdb` or `input.cif`) |
| BoltzGen | Canonical 1-based positions (mmCIF `label_asym_id` / `label_seq_id`) |
| PXDesign | Contiguous PDB author IDs, or direct mmCIF with matching author/label IDs |
| ESMFold2-pipeline | Author residue IDs (CLI normalizes mmCIF `auth_atom_id`/chains on prepare) |

## 3. Pricing and GPU policy

Check `ariax pricing --json` before choosing GPUs. `allowed_gpus` lists alternatives for one allocation (not GPU count); `priority_mode` ranks them. Never enable `turbo_mode` without explicit user authorization — Turbo multiplies hourly spend and does not pool VRAM. Allocation-hour rates already cover the full allocation (do not multiply Turbo allocation rates again). Broaden `allowed_gpus` across compatible core GPUs within budget to improve availability; update paused projects with `ariax gpu-preferences`.

## 5. Results, candidates, and logs

Check `project.design_count_source`: `project_counters` (BindCraft/BC2/ESMFold2) vs `candidate_evidence` (BoltzGen/PXDesign). Use [candidates](candidates.md), [interpretation](interpretation.md), and the protocol's `outputs.md` before ranking. `ariax logs` returns retained project compute logs only (use `--list` then `--log-ref` for worker tracebacks). Web URL: `https://www.ariax.bio/projects/<engine>/<id>`. See [recovery](recovery.md) for lost replies or failures and [storage](storage.md) for cleanup.
