# Forge recovery, human holds, revisions, and file mutations

Use when a Forge command, session, limit edit, resume, or file mutation is interrupted, conflicted, or held. Normal usage is in [Ariax Forge](../SKILL.md) and [outputs](../outputs.md).

## 1. Recovering a lost response

`forge create`, `run`, `pack`, `finish`, `sync`, and file mutations save journals before dispatch (OS state dir by default; override via `--root-dir`; terminal records prune after 14 days). Inspect with `ariax forge operations --json` and reconcile with `ariax forge recover ID [--wait]`.

- Recovery checks live and retained records before any retry. Pending unstarted commands continue under their original ID; failed, interrupted, cancelled, or uncertain commands are never duplicated.
- URL imports omit the URL from local journals — if no saved result exists, repeat `inputs add` with the original `--input-id` and `--url`.

## 2. Human holds & control/limit revisions

- Human-initiated holds/stops bump `control.revision` (`409` conflict on stale `resume`/`limit`). Inspect `ariax forge project PROJECT --json` and `ariax forge activity PROJECT --json` — **never bypass or override a human hold without explicit user authorization**.

## 3. Server-side `files recover` & permanent `files delete`

- `ariax forge files recover PROJECT --path DEST (--catalog | --archive | --artifact)` performs server-side copies into `/workspace` while enforcing active-writer and version checks.
- `ariax forge files delete` is offline-only (refused while a session is active) and **permanent** (no trash copy). For recursive deletes, if interrupted, resume the same saved operation ID with `ariax forge recover ID --wait`; inspect `progress` vs `cleanup_remaining` separately.

## 5. Session error codes

| Code | Exit | Action |
| --- | ---: | --- |
| `memory_limit_exceeded` | `11` | Reduce batch/memory, increase `--min-ram-gib`, or use a larger GPU. |
| `disk_limit_exceeded` | `11` | Free `/scratch` or `/workspace`, or increase `--min-disk-gib`. |
| `host_restarted` | `10` | Host restarted and fenced session without replaying in-flight commands; inspect saved files and `resume`. |
| `container_image_fixed` | `7` | Session tool set was fixed at start; `finish` and `resume` with all needed tools in `--tools`. |
| `incarnation_fenced` | `7` | Session fenced; `close` if open and `resume` or recreate. |
| `pending_files_use_finish` | `7` | Files pending sync on `close`; use `ariax forge finish --wait` (or `--force` only to discard). |
