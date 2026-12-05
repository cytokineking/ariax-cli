# Campaign planning and review

Operating heuristics for sizing, compute selection, and next-wave decisions (not spending authorization or experimental guarantees). Preserve explicit user limits, including a 1-design test; comparable prior campaign evidence can replace a new pilot.

## Design objective & target crop

Identify target construct, oligomeric partners, glycans, cofactors, epitope/mechanism, modality, and selectivity needs. Trim targets to the smallest fold-preserving domain that retains binding-site context, then verify shortlisted poses against the full biological assembly when available so an artificial crop face is not targeted.

## Pilot sizing & review points

A smoke test verifies execution only; a representative pilot uses the intended construct, settings, and downstream evaluation to inform scaling.

| Engine | Suggested pilot when unspecified |
| --- | --- |
| PXDesign | 25–50 designs (including AF2-IG + Protenix evaluation) |
| BoltzGen | 25–50 generated designs (`budget` = final selected count, not dollar limit) |
| ESMFold2-pipeline | 25–50 designs total across frameworks (including Protenix validation) |
| BindCraft v1.5 | Accepted-design goal; zero accepted after 25–40 trajectories warrants stopping to review settings/hotspots/crop |
| BindCraft2 | 2 accepted designs, `max_trajectories: 20`; review attempted/accepted/refolded/ranked counts before scaling |

Review high-scoring, typical, and failed examples — not just the top candidate. Design counts and `max_trajectories` bound work, not exact dollar spend; neither local polling nor account balance enforces a hard dollar ceiling. An exhausted pilot (`attempt_limit_reached` with 0 accepted) is a valid scientific outcome, not a software bug or automatic relaunch authorization.

## Compute & multi-GPU tradeoffs

Size VRAM for total effective target + binder length across the largest downstream evaluation stage (missing coordinates do not remove residues from sequence input). Default to one compatible GPU unless comparative throughput/yield/deadline evidence justifies Turbo (managed) or explicit multi-GPU concurrency (Forge). Turbo distributes work without pooling VRAM or guaranteeing lower total cost; Forge extra devices do not auto-parallelize a single command.

## Forecast from observed work

Before pilot evidence exists, report `ariax pricing --json` rates and runtime uncertainty. Afterward, sum recorded charges across all jobs/allocations (including retries, following pagination with `--details`), distinguish allocation runtime from wall time, prefer recorded charges over rate×time estimates, and never multiply allocation-hour rates by GPU count again. Zero accepted designs yields no cost-per-accepted-design estimate; state assumptions and construct/GPU differences explicitly.

## Decide the next wave from evidence

Report generated/attempted, evaluated, native-filter-passing, objective-respecting, and distinct shortlisted counts separately — label units (trajectories ≠ accepted sequence variants) and keep unknown counts unknown rather than `0`. Keep thresholds consistent within comparisons and disclose changes rather than silently relaxing filters. End reviews with a clear evidence-backed recommendation: **scale**, **continue**, **revise** (settings/epitope/crop/engine), or **stop**.
