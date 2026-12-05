# Managed operation recovery, failures, and support

For CLI flags and recovery commands, run `ariax help operations`, `ariax help recover`, and `ariax help status`.

## Uncertain submissions & lifecycle rules

- Local interruption (`Ctrl-C` or `--wait-timeout`) never cancels remote work. Reconcile uncertain create/restart requests via `ariax operations` + `ariax recover OPERATION_ID --wait` before proposing replacement work; never generate a fresh submission while an attempt is uncertain.
- Terminal `failed` operations (`retryable: false`) cannot be advanced by `recover`: diagnose cause before a separately authorized new run.
- Only `paused` projects can be restarted (`ariax restart` preserves saved scientific settings and GPU policy; scientific changes require a new project). `failed` projects cannot be restarted.
- If local journaling fails after a direct upload, reuse the printed `--input-upload-intent-id` with a writable `--root-dir` and unchanged inputs/name before expiry (~15 min).

## Provisioning and job failures

Do not guess internal provider state from generic public status; defaults below never expand spending authorization.

| Public evidence | Action |
| --- | --- |
| Provisioning/compute in progress | Poll the same project; never duplicate or alter scientific settings. |
| Restartable provisioning pause | Within existing authorization, attempt **at most one delayed restart**; escalate to support if it recurs. |
| Narrow GPU selection | Broaden `allowed_gpus` within budget/VRAM via `ariax gpu-preferences` before restart. |
| Unconfirmed stop or conflicting status/allocation | Continue read-only `status` checks and escalate to support. |
| Execution failed | Inspect `status`, `jobs`, `logs --list`, and failed worker `--log-ref`; diagnose a concrete cause before new compute. |
| Completed with zero accepted designs | Scientific review via [campaigns](campaigns.md#decide-the-next-wave-from-evidence), not automatic failure/relaunch. |

## Seek technical support

Recommend emailing `support@ariax.bio` (send only if the user explicitly asks; do not claim a ticket was created) for repeated provisioning failures after one retry, missing logs/unsupported corrections, inconsistent evidence, or unconfirmed stops. Include project/job/operation/request IDs, `ariax --version`, command, public error, expected vs observed behavior, and actions tried — never credentials, signed URLs, or bulk logs. Use `ariax feedback` to log trackable triage items.
