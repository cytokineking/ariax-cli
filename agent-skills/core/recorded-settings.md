# Recorded settings and configuration export

Use `ariax runs PROJECT [--job JOB_ID] --json` to inspect accepted settings and `ariax projects export PROJECT --output job.json` to save a reusable `job_spec`.

- Older jobs may report settings as unavailable; current schema defaults never establish which engine ran a historical campaign.
- Export preserves saved settings (including historical spellings) but **does not download inputs** — keep original structures, MSAs, scaffolds, and preparation outputs separately (RCSB entries can change; PXDesign regenerates MSAs).
- To reuse an export, reconcile against the live schema, prepare inputs, and validate before `ariax submit` (creates a new billable campaign; `ariax restart` continues a paused project with its recorded engine). Download needed candidate tables/structures before continuation overwrites them.
