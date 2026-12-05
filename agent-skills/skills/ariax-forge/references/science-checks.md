# Scientific preflight and output checks

Two customer-facing Python helpers ship under `agent-skills/skills/ariax-forge/scripts/` (discover exact paths via `ariax skills forge --tool <tool> --json`):

| Guide | Key in `data.references` | Purpose | Dependencies |
| --- | --- | --- | --- |
| `freebindcraft` | `freebindcraft-preflight` | Checks target PDB author register, hotspots, family lengths, and accepted-design count | Python stdlib |
| `boltz2` | `boltz2-affinity-check` | Checks native affinity JSON filename, finite values, probability range, and two-head ensemble completeness | Python stdlib |

Stage the helper with `ariax forge inputs add` and run it in `base` (or the matching tool container). Both helpers are read-only and exit nonzero on rejection. They verify format constraints only — they do not verify common origin, atomic completeness, chemistry, or prediction quality (see [FreeBindCraft inputs](freebindcraft-inputs.md) and [Boltz-2 affinity](boltz2-affinity.md)). For multi-predictor interface scoring handoffs, use the `interface-scores` tool (`ariax skills forge --tool interface-scores --read`).
