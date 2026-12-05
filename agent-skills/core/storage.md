# Inspect storage and delete saved files

Run `ariax help storage` and `ariax help delete` for full command syntax, flags, and limits.

## Non-obvious storage semantics

- **Cached reads:** `storage usage` never initiates scans; `--refresh` triggers background measurement on managed projects (reusable for 5 min). Forge reads its file catalog. Null bytes/counts mean unknown.
- **Do not add or subtract independent counters:** Managed namespace bytes include hidden objects; `pending_deletion_bytes` overlaps that total (never add them). Bound input bytes and retained archives are separate timestamped observations excluded from current namespace bytes. Forge catalog bytes, physical backlog, and retained recovery archives are separate observations.
- **Pagination & summaries:** Empty visible `storage ls` pages can still return `next_cursor` (hidden entries bound traversal); pass `--cursor` explicitly rather than auto-crawling everything. `largest_files` is the global top-20 safe files from a full scan; directory summaries cover up to 32 top-level roots (`summaries_truncated` flags partial coverage).
- **Downloads:** `ariax results PROJECT --source storage --path FILE --download DIR` downloads one exact server-approved file (a `downloadable` hint grants no authority); Forge downloads use `ariax forge download`.

## Deletion & cleanup invariants

- Confirm explicit user authorization before any deletion. Preview managed path deletions with `--dry-run` / `--preview` first (timestamped bounded preview, not a frozen plan; partial totals stay null).
- Whole-project deletion (`ariax delete PROJECT`) is irreversible, blocks managed resume immediately, requires aborting active managed projects first, and excludes separately retained Forge archives.
- Selected deletion (`ariax storage delete`) works on completed/failed/aborted managed projects (paused projects must keep files for resume), hides paths immediately while physical cleanup finishes asynchronously, and leaves unselected archives/copies intact.
- Keep `.ariax/operations/` (or `.ariax/forge/` for Forge absolute paths) on uncertainty and reconcile with `recover`; never change target under an existing receipt. `storage status --wait` is read-only and stops at `verified_empty`; zero object count is meaningful only with `last_complete_check_at`. Use the project UUID after deletion.
