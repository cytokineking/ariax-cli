# Interpreting protein-design results

Read with the engine's `outputs.md` before evaluating a pilot or selecting candidates. Computational pass/rank supports experimental prioritization only — it does not establish binding, affinity, stability, or activity.

## Four separate scientific questions

1. Does the binder have a plausible, confidently predicted fold?
2. Is the predicted binder–target interface confident?
3. Does the evaluated complex preserve the designed pose and requested epitope?
4. Is that pose compatible with the biological assembly and intended mechanism (e.g., steric blocking vs partner complex, counter-target selectivity)?

## Structure stages & identity rules

- Distinguish generated backbones, inverse-folded intermediates (some have placeholder sidechains), refolded complexes, and binder-only refolds.
- Map chains by sequence/residue numbering rather than assuming labels survive pipelines.
- **Align target coordinates** before measuring binder-pose RMSD; self-aligning the binder measures fold similarity only, not binding-site retention.
- Keep each metric tied to one candidate, stage, model, and seed — never splice best confidence from one run with best RMSD from another.

## Metric glossary & traps

| Metric | Meaning | Key traps |
| --- | --- | --- |
| **pLDDT** | Local structure confidence (higher better) | Scale varies (`0–1` vs `0–100`) and residue scope varies; not thermodynamic stability or affinity. |
| **pTM** | Global fold/domain confidence | Dominated by a large well-predicted target; not an interface metric. |
| **ipTM** | Relative subunit placement (higher better) | Whole-complex ipTM can reflect native target–target interfaces; check chain scope. |
| **ipSAE** | PAE-derived interface confidence (higher better) | Depends on implementation, directionality (`min` vs `max`), chain pairs, and cutoffs; not affinity. |
| **iPAE / PAE** | Relative positioning uncertainty (lower better) | Raw PAE is in Å; producer-scaled PAE is not — never apply Å cutoffs to scaled fields. |
| **Target-aligned RMSD / DockQ** | Agreement between designed and refolded pose | Computational self-consistency only, not experimental complex accuracy. |
| **Native pass / rank scores** | Workflow filter pass or pool-relative ordering | Ranked/selected ≠ passed; pool z-scores and composite ranks are not comparable across engines/waves. |
| **BC2 `i_pDAE` / `i_pAE`** | Normalized `0–1` interface scores (higher `i_pDAE`, lower `i_pAE`) | `i_pAE` is normalized, not Å; preserve per-target vector order and detarget signs. |

For VHH/scFv, inspect CDR confidence and CDR–target contacts separately from the conserved framework (framework scores mask weak loops); for BC2 scFv, linker design is a separate construct step. Check sequence/structure liabilities (hydrophobic patches, homopolymers, clashes, disulfides) appropriate to modality.

## Fair comparison

No universal ipTM/ipSAE/pLDDT cutoff applies across engines or targets. Keep units, seed count/aggregation, and MSA/template conditions visible. Favor diverse backbones/modes over near-duplicates. Missing/nonfinite metrics stay unknown (never `0` or pass); constant values may be documented placeholders rather than bugs.

## Standardized handoff template

Run `ariax summary <PROJECT> --json` (or `ariax forge summary <PROJECT> --json`) and present five sections:

1. **Status & link:** project name, ID, protocol, status, `project_url`.
2. **Funnel & top candidates (or workspace):** planned → attempted → evaluated → passed → accepted (keep unknowns unknown, never `0`) + top-N metrics with explicit scales (`0..1`, `0..100`, `Å`), or Forge sync/durability state and key `/workspace` outputs.
3. **Resources & storage:** GPUs, jobs/sessions, runtime, recorded spend, storage bytes/files.
4. **Warnings & next actions:** zero-accepted pilots, pending sync, hygiene/cleanup alerts, human holds, concrete next commands.
5. **Caveat:** computational acceptance supports experimental prioritization only; it does not establish binding, affinity, stability, or activity.
