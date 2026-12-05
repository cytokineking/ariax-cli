# Raw `curl` fallback

Use only when `ariax` CLI cannot run; prefer the CLI for local structure validation, idempotent journaling, and checksummed downloads. Fetch the full `/api/v1` contract from `$ARIAX_BASE_URL/api/v1/openapi.json`.

## Auth & safety

Ask the user to set `ARIAX_API_KEY` in their own terminal/secret manager (never in conversation or process argv):

```sh
export ARIAX_BASE_URL='https://www.ariax.bio'
AUTH_HEADER="Authorization: Bearer ${ARIAX_API_KEY:?ARIAX_API_KEY is required}"
```

Use `curl --silent --show-error --fail-with-body`. Never call unversioned, admin, payment, or internal endpoints with an API key, and never send `AUTH_HEADER` to presigned object-storage upload/download URLs (treat signed URLs as temporary secrets).

## Structure upload & preflight invariants

Raw `/api/v1/uploads/init` + `PUT` skips CLI structure checks: raw clients must validate residue registers, sequences, and GPU policies themselves (BindCraft requires `input.pdb`; ESMFold2 mmCIF uploads require both `_atom_site.label_atom_id` and `_atom_site.auth_atom_id` plus 1-char alphanumeric chain IDs; PXDesign rejects gapped PDBs; BoltzGen mmCIFs require `_entity_poly_seq`). Upload intents expire after ~15 minutes.

## Idempotent mutations (`POST /api/v1/projects`, `/restart`)

Before any spending `POST`, create a private `0700` operation directory storing `origin`, `action`, `key` (`uuidgen`), `account.json` (`/api/v1/me`), `path`, and `body.json`, then send `Idempotency-Key: $IDEMPOTENCY_KEY`.

- On `202` or lost reply, poll `GET /api/v1/operations/$IDEMPOTENCY_KEY?action=project:create` (or `project:restart`) rather than generating a new key.
- Verify actor/billing account match before replay; stop on `409 idempotency_conflict`; after the 7-day retention window, inspect projects before re-creating.
- For manual artifact downloads, validate relative paths (reject absolute paths and `.`/`..` segments) and avoid clobbering existing files. Follow [recovery](recovery.md#provisioning-and-job-failures) for failures and support.
