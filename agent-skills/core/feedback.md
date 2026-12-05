# Feedback and engineering triage

Run `ariax help feedback` for all flags. `ariax feedback` submits redacted reports to Ariax engineering triage and returns `data.feedback_id`, `data.fingerprint`, and `data.triage_status` (`--dry-run` previews offline without credentials; `--attach-last-error` attaches a sanitized 6-field error summary; `--operation-id UUID` makes retries idempotent).

- **Consent (`ARIAX_AUTO_FEEDBACK`):** `ask` (default) — show a 1-line redacted summary or `--dry-run` preview and ask the user before submitting; `friction` — allows automatic friction/bug submission in agent shells; `off` — suppresses stderr advisories.
- **Privacy:** Never include credentials, signed URLs, biological sequences, atomic coordinates, or bulk logs (client-side redaction also scrubs common patterns automatically). Recommend emailing `support@ariax.bio` with the `feedback_id` only if asked (see [recovery](recovery.md#seek-technical-support)).
