<h1 align="center">Ariax CLI</h1>

<p align="center">
  Run protein-design campaigns from your terminal—or let a coding agent run them with you.
</p>

<p align="center">
  <img src=".github/assets/ariax-cli-terminal.png" alt="Terminal window displaying ARIAX CLI in cyan and violet block lettering">
</p>

<p align="center">
  <a href="https://www.ariax.bio">Website</a> ·
  <a href="https://www.ariax.bio/docs">Docs</a> ·
  <a href="https://www.ariax.bio/settings/api-keys">API keys</a> ·
  <a href="https://www.ariax.bio/pricing">Pricing</a> ·
  <a href="https://www.ariax.bio/contact">Support</a>
</p>

`ariax` is the command-line interface for [Ariax Bio](https://www.ariax.bio),
a platform for running modern protein-design workflows without managing GPU
infrastructure. It prepares inputs, launches projects, follows progress, and
downloads results from your terminal, scripts, or an AI coding agent.

Start with the scientific goal and choose an execution model. **Managed
projects** run a defined workflow: Ariax provisions compute, runs its stages,
reports engine-specific status and results, persists artifacts, and cleans up.
Use one when its live schema supports the experiment. **Forge** provides a
workspace for explicit native commands and composed workflows. You plan the
commands, inputs, output checks, saves, and session closure; Ariax enforces
access, isolation, billing, and the resource lifecycle. Shared engine names do
not imply interchangeable settings or supported modes. See
[engine choice](agent-skills/core/engine-choice.md), or run
`ariax skills --reference engine-choice --read --json`.

| Workflow | What you can design |
| --- | --- |
| [BindCraft](https://www.ariax.bio/docs/bindcraft-project-setup) | De novo miniproteins and linear alpha-helical peptides ([agent guide](agent-skills/skills/ariax-bindcraft/SKILL.md)) |
| [BindCraft2](https://www.ariax.bio/docs/bindcraft2-project-setup) | Proteins, peptides, VHHs, scFvs, Fabs, ARPs, oligomers, and multidomain binders ([agent guide](agent-skills/skills/ariax-bindcraft2/SKILL.md)) |
| [BoltzGen](https://www.ariax.bio/docs/boltzgen-project-setup) | Miniproteins, VHHs, linear and cyclic peptides, helicons, and miniproteins targeting small molecules ([agent guide](agent-skills/skills/ariax-boltzgen/SKILL.md)) |
| [PXDesign](https://www.ariax.bio/docs/pxdesign-project-setup) | Diffusion-designed miniprotein binders ([agent guide](agent-skills/skills/ariax-pxdesign/SKILL.md)) |
| [ESMFold2-pipeline](https://www.ariax.bio/docs/esmfold2-pipeline-project-setup) | Miniproteins, VHHs, and scFvs ([agent guide](agent-skills/skills/ariax-esmfold2-pipeline/SKILL.md)) |

## Install

Install [Node.js 20 or newer](https://nodejs.org/), then use the install script
for the latest GitHub build:

```sh
curl -fsSL https://raw.githubusercontent.com/cytokineking/ariax-cli/main/install.sh | sh
```

The latest stable release published on [npm](https://www.npmjs.com/package/ariax-cli)
can also be installed as follows. The npm channel can lag the GitHub build:

```sh
npm install --global ariax-cli@latest
```

Both methods require Node.js and npm. Check your installed version, channel,
and commit with:

```sh
ariax --version
ariax help
```

## Updates

During interactive use and in agent shells, the CLI checks for updates on a daily schedule. npm
installs check the latest npm release; script installs check GitHub `main` for a
new commit, even when the version number stays the same. It shows a notice when
an update is available. Updates are installed only when you request them:

```sh
ariax upgrade --check    # Check now
ariax upgrade            # Update your current channel, with confirmation
ariax upgrade --yes      # Update without a prompt
```

Codex and Claude Code receive a `cli_update_available` notice on stderr during
ordinary commands such as `ariax skills --json`, including noninteractive
runs. It recommends `ariax upgrade` on the current install channel. Each agent
and the interactive terminal have their own notification cache. Other agent
launchers can opt in with `ARIAX_AGENT=1`. JSON results stay on stdout.
CI and ordinary piped scripts skip automatic checks. Use
`NO_UPDATE_NOTIFIER=1` to disable them or `ariax upgrade --check --json` for
an explicit check.

### Switch between npm and the script install

```sh
ariax upgrade --channel npm       # Switch to the latest stable npm release
ariax upgrade --channel github    # Switch to the latest GitHub main commit
```

You can also rerun either installation command above to switch. Both methods
use the same npm-managed package and `ariax` command, so switching replaces the
existing installation and preserves your login and project files. It works even
when both builds have the same version; switching to npm may select an older
build than GitHub. Future upgrades follow the channel you selected.

Use the same Node.js installation and npm global prefix for both methods. If you
have multiple installations, compare `type -a ariax` with `npm prefix --global`.
For an existing installation under `/opt/homebrew`, for example, target it with
`npm_config_prefix=/opt/homebrew ariax upgrade` (add `--channel npm` to switch).

## Connect your account

Create a key on the [Ariax API keys page](https://www.ariax.bio/settings/api-keys),
then connect the CLI:

```sh
ariax login
ariax me
```

`ariax login` accepts the key in a hidden prompt, verifies it with Ariax, and
saves it in your system credential store. If the system store is unavailable,
the CLI asks before using a user-only credential file. The first authenticated
command can start the same login flow automatically.

Run `ariax logout` to remove the locally saved credential. This does not revoke
the key in your Ariax account. For non-interactive automation, inject
`ARIAX_API_KEY` from your secret manager; it takes precedence over saved login.
Tools that can supply a secret through standard input may use
`ariax login --with-token` as the non-interactive equivalent.
The CLI intentionally does not support `--api-key`, because command-line
secrets can appear in shell history and process lists.

If a key is revoked or rotated, the next authenticated command reports that
Ariax rejected it and exits with code `2`. Follow the printed `action`: create
or copy a new key, then run `ariax login` to replace a saved key. If you use
`ARIAX_API_KEY`, update it in your environment or secret manager instead; it
takes precedence over saved login. The failed command is not replayed
automatically, so rerun it after updating the key.

## Run a managed project

Discover the live API contract, then copy a starter job file:

```sh
ariax protocols
ariax schema bindcraft-v1.5 --raw -o bindcraft-schema.json
ariax skills --read --no-json
ariax skills bindcraft-v1.5 --read --no-json
```

Read the output reference before running if it affects required stages or
saved files; otherwise load it when reviewing results.

Edit `job.json` for your target, then validate it with the structure file.
Validation does not start compute.

```sh
ariax validate -f job.json --input ./target.pdb
```

Once it passes, submit and wait. **Submission starts billable compute.**

```sh
ariax submit \
  -f job.json \
  --input ./target.pdb \
  --name first-bindcraft-run \
  --wait
```

Use the returned project ID to come back later or download results:

```sh
ariax skills bindcraft-v1.5 --reference outputs --read --no-json
ariax status <PROJECT_ID> --wait
ariax results <PROJECT_ID> --download ./ariax-results
```

BindCraft2 jobs can name several target and scaffold files. Put those exact
basenames in one directory and use `--input-dir` with `inputs inspect`,
`inputs prepare`, `validate`, and `submit`. It is mutually exclusive with
`--input`. The prepared directory contains the normalized job, every required
file, and a manifest of byte counts and SHA-256 hashes.

The browser URL is `https://www.ariax.bio/projects/<engine>/<id>`, where the
engine segment is `bindcraft`, `bindcraft2`, `boltzgen`, `pxdesign`, or `esmfold2-pipeline`.

Starter files for all five workflows are in
[`agent-skills/examples/`](agent-skills/examples). Always use `ariax schema`
and the matching agent guide for current fields, target preparation, and
residue numbering.

## Inspect and prepare inputs locally

These commands require no API key. Inspection reads a local structure or downloads
one structure from the fixed RCSB files endpoint (mmCIF by default; PDB when
the explicit job selects BindCraft):

```sh
ariax inputs inspect --input ./target.pdb --json
ariax inputs inspect --pdb 1ABC --json
ariax inputs inspect --input ./target.cif -f job.json --full --json
ariax inputs inspect --input-dir ./bc2-inputs -f bc2-job.json --details --json
ariax inputs prepare --input ./target.cif -f job.json --output ./prepared --json
```

Inspection reports chain IDs, sequence sources, author/label residue mappings,
unresolved sequence regions, and warnings. With `-f`, `preparation.ready` reports
whether the explicit job can be prepared and lists proposed supported repairs.
Inspection itself does not validate the full server schema. Default console output
omits sequence text and limits mapping rows. BindCraft2 compact inspection reports
only relevant filenames and roles, targets, selected chains or FASTA records,
authoritative chain counts and visible preview truncation, lengths, selector
validation, scaffold edits, and warnings. Use `--full` for
complete sequences and residue maps, and `--details` for manifest hashes, build
identity, and the prior diagnostic field layout; the flags can be combined. Other
protocols keep their released bounded inspection shape, where each chain's
`residue_count` is authoritative and `residues_truncated` marks a preview. For
example, a PD-1 chain with 106 mapped residues can have 85 preview rows. Both
sources have a 10 MB limit. RCSB downloads have a 30-second total timeout;
`--timeout` can lower it. Download redirects are rejected.

Preparation requires explicit protocol and chain selections in `job.json`; it
never chooses target sites or prompts for missing sequences. These are structure-dependent
checks; use `ariax validate` for the live server schema. Preparation writes a new
`input.pdb` or `input.cif`, `job.json`, and `input-manifest.json` into `--output`.
The original input and job remain untouched. An identical repeat succeeds without
rewriting files; a different preparation requires another output directory.
Supported repairs include ESMFold2 author atom IDs/chain IDs and missing PXDesign
polymer metadata. PXDesign PDBs whose full sequence cannot survive its coordinate
converter are rejected: provide canonical mmCIF with the full polymer sequence
and matching author/label identifiers.

The version-1 `ariax_input` manifest records CLI version/channel/source revision,
source and prepared byte SHA-256 hashes, exact source/prepared job hashes, selected
chains, sequence sources, residue maps, unresolved regions, typed supported
transformations, and preparation notes. File references are relative to the
manifest directory. `sequence_position` is 1-based in the recorded sequence;
author and label numbers remain in their respective coordinate conventions.
Unavailable mappings are `null`, never guessed. Sequences derived from observed
coordinates cannot reveal unresolved terminal residues. The full manifest is
always written even when console output is compact.

Validate and submit the saved pair together. Submission starts billable compute:

```sh
ariax validate -f ./prepared/job.json --input ./prepared/input.cif
ariax submit -f ./prepared/job.json --input ./prepared/input.cif --name prepared-run
```

## Storage and deletion

Inspect cached storage with `ariax storage usage --json`, or one project with
`ariax storage usage PROJECT_ID --json`. Use `--refresh` on a live managed project
to request background measurement; ordinary reads never scan. Browse one bounded
directory page with `ariax storage ls PROJECT_ID --path output --json`; pass the
returned `--cursor` explicitly for another page, including after an empty visible
page. Unknown/stale observations and independently measured quantities remain
explicit. See the [storage guide](agent-skills/core/storage.md) for filters,
server-wide sorting, native Forge Files and supported input/result downloads
through `ariax results PROJECT_ID --source storage --path FILE --download DIR`.

Deletion permanently removes current saved project files and prevents managed
resume. Paused and terminal managed projects can be deleted; abort active
projects first. Native Forge controls and separately retained archives keep
their existing semantics.

```sh
ariax storage status PROJECT_ID
ariax delete PROJECT_ID --yes --wait --wait-timeout 300
```

Omit `--yes` for an interactive confirmation. The CLI saves the exact request
before dispatch and reuses an uncertain receipt on retry. Use `--request-id UUID`
or `ariax recover UUID` for explicit recovery with the original account/origin.
`ariax storage status PROJECT_ID --wait` only observes; it does not repeat deletion.
Pending, attention, unknown counts and timestamped verified-empty observations
remain distinct. Timeout or interruption leaves backend cleanup running. See
the [storage guide](agent-skills/core/storage.md) for recovery and native Forge
differences.

Select a file or folder on a completed, failed or aborted managed project:

```sh
ariax storage delete PROJECT_ID --path output/models --recursive --dry-run --json
ariax storage delete PROJECT_ID --path output/models --recursive --yes --json
ariax storage status PROJECT_ID --deletion-id REQUEST_UUID --wait --json
```

Dry-run only reads a bounded preview. Recursive scope includes hidden descendants;
root deletion requires `ariax delete`. Paused projects must keep files for resume.
Selected deletion hides matching paths immediately while leaving workflow status
unchanged; physical cleanup can remain pending. Unselected archives and other
copies remain readable. Keep the saved UUID and exact target on uncertainty;
`ariax recover UUID` reconciles the existing receipt. Forge absolute Files paths
reuse the native deletion engine and its original journal/recovery commands.

## Use Ariax with a coding agent

The CLI package includes portable Markdown skills for agents. No MCP server is
required. Run `ariax login` once on the machine where the agent uses the CLI,
then give the agent this:

```text
Use the Ariax CLI for my scientific goal. Verify `ariax --version` and tell me
if the CLI recommends an update. Install it only if I ask.
Read `ariax skills --reference engine-choice --read --json`
and choose a managed project or Forge for my goal, preserving my
chosen engine and existing compute authorization. Read the selected guide and
the relevant live schema or the guide for the exact Forge tool and mode. Check
current pricing and prepare the inputs and configuration. For managed work,
validate, submit within my authorized scope, monitor, and retrieve results. For
Forge, plan the native commands, inspect results, flush changed files, close
the session, and verify persistence and resource release. Reconcile uncertain
requests before repeating work. If Ariax is not connected, ask me to run
`ariax login` in my terminal. Never ask me to paste an API key into this
conversation or pass one as a command-line argument.
```

The [shared agent workflow](agent-skills/SKILL.md) covers safe submission,
recovery, monitoring, and downloads. Each protocol guide adds its scientific
capabilities and input rules. Install the bundled agent skill into Claude Code,
Codex, Cursor, or Antigravity with `ariax skills install` (check with
`ariax skills status`), and route across managed protocols and Forge without
authentication using `ariax discover --query "<goal>"` or
`ariax forge catalog --tool TOOL --with-guide`.

## Command overview

| Task | Command |
| --- | --- |
| Local input inspection/preparation | `ariax inputs inspect --input FILE`, `ariax inputs prepare --input FILE -f job.json --output DIR` |
| Connect or disconnect | `ariax login`, `ariax logout` |
| Account and discovery | `ariax me`, `ariax protocols`, `ariax schema <PROTOCOL>`, `ariax skills [PROTOCOL] [--reference ID] --read` |
| Forge discovery and sessions | `ariax forge catalog --compact`, then `ariax forge catalog --tool TOOL --model MODEL --mode MODE --json`; `ariax forge create --wait`, `status`, `run --wait-ready --wait`, `pack --wait`, `recover`, `finish --wait`; read `ariax skills forge --read` |
| Forge inputs and durable outputs | `ariax forge inputs add`, `inputs status`, `pack`, `sync`, `files`, `files hydrate`, `files delete`, `files recover`, `download`, `link`; read `ariax skills forge --reference outputs --read` |
| Storage usage & cleanup | `ariax storage usage [--refresh]`, `projects`, `project PROJECT`, `entries PROJECT`, `suggest PROJECT`, `delete PROJECT --path P [--preview]`, `deletion PROJECT ID` |
| Current GPU hourly prices | `ariax pricing`, `ariax pricing --json` |
| Validate | `ariax validate -f job.json [--input target.pdb]` |
| Launch | `ariax submit -f job.json --name NAME [--input target.pdb] [--wait]` |
| Recover an attempt | `ariax operations [OPERATION_ID]`, `ariax recover OPERATION_ID [--wait]` |
| Find and monitor | `ariax projects`, `ariax status <PROJECT_ID>`, `ariax jobs --project <PROJECT_ID>` |
| Inspect output | `ariax logs <JOB_ID> --list`, `ariax logs <JOB_ID> --log-ref PATH`, `ariax results <PROJECT_ID> --download ./results` |
| Scientific handoff summary | `ariax summary <PROJECT_ID> [--top 5] [--include-sequences] --json`, `ariax forge summary <PROJECT_ID> --json` |
| Control a project | `ariax pause <PROJECT_ID>`, `ariax restart <PROJECT_ID>`, `ariax abort <PROJECT_ID>` |
| Inspect run evidence | `ariax runs PROJECT_ID [--job JOB_ID] --json` |
| Read candidate tables | `ariax candidates PROJECT_ID [--view final\|all\|diagnostics] [--all] --json` |
| Export configuration | `ariax projects export PROJECT_ID --output job.json` |
| Change GPU preferences | `ariax gpu-preferences <PROJECT_ID> -f preferences.json` |
| Submit feedback for triage | `ariax feedback --type bug\|agent-friction\|docs-gap\|missing-capability\|technical-support\|feature-request\|other --summary "Short summary" --message "Details" [--attach-last-error] [--dry-run]` |
| Check or install updates | `ariax upgrade --check`, `ariax upgrade` |

Use `forge catalog --compact` to find tool and model IDs. Add `--tool TOOL`
with `--model MODEL` or `--mode MODE` to see model and mode IDs, hardware
requirements, terms and citations. Consult the tool guide for workload limits.
A null hardware requirement means the value is unknown.
Model and mode filters cannot be combined with `--compact` or `--details`.

Forge saves each supported request under `.ariax/forge/` in `--root-dir` and
prints its ID before sending it. Temporary failures are retried a bounded number
of times using the same request; if the outcome is still uncertain, use
`ariax forge operations` to find the ID, then `ariax forge recover OPERATION_ID`
with the same root, account, and API origin. Operation listings report the
last locally observed state; inspect or recover an ID for its current outcome.
For commands it checks live and retained records first. A failed or interrupted
command is never rerun under a new ID. URL inputs are not saved in the journal:
when their source cannot be confirmed from the saved result, provide the
original URL again with the same input ID.

An Ariax API transport failure reports JSON `error.code: "network_error"`,
`retryable: true`, and exit code 9. Exit code 9 also covers other conditions,
including HTTP 504, so inspect the error code and action for context.
Check the client's network connection and retry the same read when connectivity
returns. A disconnected client cannot determine whether remote work is still
running; retain the original IDs and reconcile uncertain submissions before
taking further action.

Use the following to wait for the selected tool, explicitly listed inputs, and
available command resources, then follow the result:

```sh
ariax forge run SESSION --tool TOOL --wait-ready --input-ids ID,... --wait -- COMMAND ARG...
```

Omit `--input-ids` when no staged inputs are needed. `--wait-timeout SECONDS`
limits this local operation (default 1800); `--timeout-seconds` limits remote
execution (default 86400). Ctrl-C or a local timeout leaves accepted remote work
running; recover the same ID rather than starting another command.

`ariax forge pack SESSION --src PATH --dest /workspace/archives/NAME.tar.zst --wait`
stages bulk `/scratch` or `/workspace` directories in `/scratch`, verifies
archive integrity, automatically shards archives above `--max-shard-gib`
(default 10 GiB), writes a companion manifest, and moves finalized outputs into
`/workspace/archives/`.

`ariax forge finish SESSION --wait` asks the server to finish accepted work,
save files, and release compute. Its fixed remote deadline defaults to 3600
seconds; `--timeout-seconds` sets it for a new finish request. The result
separately reports execution, pre-stop save, final durability and release. A
local wait timeout does not extend the remote deadline or cancel the request.
`ariax forge close SESSION [--wait]` stops immediately (75-second final sync
ceiling) and guards against closing when commands are active (or status cannot
be verified) or any files remain pending sync unless `--force` is passed. `ariax forge create`, `resume`, and `close`
support `--wait` and `--wait-timeout`. `ariax forge run --wait`, `pack --wait`,
and `watch` return a bounded `output_tail` (configurable with `--tail N`,
default 80 lines / 4 KiB) and exit with code `11` when a remote command fails
(or `10` if the remote host restarted with `host_restarted`).

By default, `ariax forge create` and `ariax forge resume` start sessions without
outbound internet access or local TCP networking inside commands for faster
startup and broader capacity; tools and weights are preinstalled, and remote
files can be staged via `ariax forge inputs add --url`. Pass `--internet` when
commands need outbound internet access (such as `--use_msa_server`,
`pip install`, or `curl`) or local TCP networking (such as multi-process
distributed runs). Session limit and lifecycle error codes surface actionable
guidance: `memory_limit_exceeded` (exceeded session RAM limit, exit `11`),
`disk_limit_exceeded` (exceeded workspace/scratch disk limit, exit `11`),
`host_restarted` (remote host restarted and fenced the session without replaying
in-flight commands, exit `10`), `container_image_fixed` (session tool set was
fixed at start; finish and resume with all needed tools in `--tools`, exit `7`),
and `incarnation_fenced` (session was fenced; close/recreate, exit `7`).

### Exit codes

| Code | Meaning |
| --- | --- |
| `0` | Success |
| `1` | Usage or configuration error |
| `2` | Authentication failure (HTTP 401, missing/invalid API key) |
| `3` | Authorization failure (HTTP 403) |
| `4` | Not found (HTTP 404) |
| `5` | Validation failure (HTTP 400/413/422, local validation) |
| `6` | Payment or credit rejection (HTTP 402) |
| `7` | Conflict (HTTP 409, including `idempotency_conflict`, `pending_files_use_finish`, `container_image_fixed`, and `incarnation_fenced`) |
| `8` | Rate limited (HTTP 429) |
| `9` | Network or timeout failure (transport error, HTTP 504, local `--wait-timeout`) |
| `10` | Server failure (HTTP 500/502/503, `host_restarted`, unexpected status) |
| `11` | Remote command failed (Forge command exited nonzero, interrupted, timed out, or hit `memory_limit_exceeded` / `disk_limit_exceeded`) |
| `130` | Interrupted (`SIGINT` during `--wait`; remote work continues) |
`ariax forge files recover PROJECT` copies an authorized catalog version,
archived file, or managed artifact into the current project workspace; the
server performs the copy and enforces the destination's writer and version.
`forge resume` and `forge limit` fetch their current revision when omitted and
retain it in the saved request. A later control change remains a conflict.
Resume loads all saved files by default. Repeat `--hydrate /workspace/path` or
`--hydrate /inputs/path` to load only selected files and directories, and use
`ariax forge files hydrate SESSION --path PATH --wait` to load another saved
file into a running session. Omitted files remain saved and count toward the
project's 1 TiB and one-million-entry limits. `ariax forge files PROJECT` returns one page;
pass its `next_cursor` to `--cursor` for the next page. `ariax forge files
delete PROJECT --path PATH [--recursive] --wait` permanently deletes a saved
file or directory and frees its project quota. Recursive deletion is driven by
the CLI; if interrupted, use `ariax forge recover ID --wait` to continue with
the saved operation ID. Storage cleanup is reported separately.

The [RFd4 Forge guide](agent-skills/skills/ariax-forge/tools/rfd4.md) documents a
native joint sequence and structure design workflow. Its checks are bounded;
consult the live catalog for availability, supported modes and resources.

The [Mol-1 guide](agent-skills/skills/ariax-forge/tools/mol1.md) describes
prepared-JSON molecular prediction, recorded scope and limits. Consult it with
the live catalog before selecting the tool.

For structure-backed BoltzGen jobs, `--input` is required on both `validate`
and `submit`. The `miniprotein-small-molecule` mode has no structure input.

Run `ariax help <COMMAND>` for complete usage. Add `--json` for scripts, and
keep human help output out of the JSON file. The [safe shell example](agent-skills/core/examples.md#safe-scripted-output)
preserves the CLI exit code and stderr before parsing. Submit,
restart, and recovery require an API key with both `read` and `write` scopes.
Before a spending request, the CLI records its original key, exact request, API
origin, account, source hashes, upload intent, and frozen prepared input under
`<root-dir>/.ariax/operations/`. Each attempt has a separate private record;
credentials and signed URLs are excluded.

If a submit or restart reply is lost, use `ariax operations` to find its local
operation ID, then reconcile that retained operation once with
`ariax recover OPERATION_ID`. An `in_progress` result can be followed with
`--wait`, which only polls. If remote reconciliation establishes `state: failed`,
JSON `error.message` includes the operation ID and `state: failed`;
`error.retryable: false` marks that operation terminal, so repeated recovery
cannot advance it. Record the cause, diagnose it, and create a separate fresh
operation only if it fits the user's existing campaign authorization; obtain
authorization for any material change. Never generate a fresh submission
automatically while the first response remains uncertain. Recovery first checks
the actor-owned server record. It replays the saved request with the same key only
when no record exists within the retention window, or the server permits reclaiming
an unstarted lease. `202 in_progress` remains recoverable even before a project ID
exists. Waiting never replays a request. Changed existing source files, prepared
bytes, accounts, or origins block replay; deleted original files can be recovered
from the frozen request and input. After the server's seven-day retention window,
inspect the project before creating a new attempt: the old key cannot safely be
replayed.

Interrupting `--wait` leaves remote work running. Continue with
`ariax recover OPERATION_ID --wait` or `ariax status PROJECT_ID --wait`.
Existing `resume.json` files still work with `ariax status --resume --wait` and
`ariax submit --resume`; new status waits are stored separately per project.
Operation records remain available after completion for reconciliation. Their
`completed` state means the create/restart request completed, not that the compute
job finished; use project status to track compute.

Use `ariax pricing` to check current hourly prices, or `ariax pricing --json`
for the API rates and pricing source. Prices are USD per complete allocation-hour.
Turbo hourly pricing is `single-GPU hourly price × GPU count`.

`data.rates[].hourly_rate` is the current CLI price for the complete GPU allocation.
Use `standard_hourly_rate` for comparison and `promotion` metadata for the offer
label, active flag, and dates. The server selects the price and handles expiry.
Read `quote_is_binding` and `rate_lock_event` before estimating cost; recheck
prices for a new allocation or restart. Existing allocations retain their
recorded rate. Launching through the website or an unmarked API client can
change eligibility.

Choose as many compatible GPUs as the user's memory and hourly budget limits
allow to improve availability. A single compatible core GPU is accepted with an
availability advisory; limited-only selections are rejected. Core choices are
`H100`, `A100_80GB`, `L40S`, `RTX6000PRO` for BindCraft, BindCraft2, and
BoltzGen; PXDesign excludes `RTX6000PRO`; ESMFold2-pipeline permits `H100`,
`A100_80GB`, `RTX6000PRO` as core. `A100_40GB`, `A6000`, `H200`, and `B200` are
supplemental, not core. The live schema defines full compatibility and defaults;
memory requirements still apply. `allowed_gpus` lists alternatives for one
allocation, while `priority_mode` ranks them; it does not enable Turbo or raise
GPU count. Keep an existing project's saved or user-specified selection unless
replacement is authorized.
If no core class fits, explain the budget or memory conflict; correct invalid
saved policies with `ariax gpu-preferences` before restart.

Plan campaign scope with a representative pilot or comparable prior campaign
evidence. Before that evidence exists, report hourly prices and runtime
uncertainty; afterward, use observed work, runtime, and recorded costs for a
cost estimate with its assumptions before scaling. Design counts and trajectory caps bound work,
not exact dollar spend. Preserve explicit small tests and existing authorization.
See [campaign planning](agent-skills/core/campaigns.md) for pilot suggestions and
forecast limits.

GPU preference files replace the saved allocation policy, for example:

```json
{"priority_mode":"cost","allowed_gpus":["H100","A100_80GB"],"turbo_mode":false,"turbo_multiples":[]}
```

`priority_mode` and `allowed_gpus` are required. Omitted `turbo_mode` defaults
to `false`; when it is `true`, omitted or empty `turbo_multiples` selects
`[2,4,8]`. Preferences apply to the next provisioning attempt. Saving them
does not change active GPU instances or restart the project.

Only paused projects can be restarted. Failed projects cannot be restarted;
inspect retained worker logs and contact support@ariax.bio.
`ariax recover` reconciles an uncertain create/restart request, rather than
restarting failed compute.

While provisioning is in progress, poll the same project. For a clearly
restartable provisioning pause, the default is one delayed retry within existing
authorization, then support if it recurs; follow explicit user and server guidance.
Also seek support for failures with missing logs or no supported correction,
inconsistent public status/results/allocation evidence, or an unconfirmed stop.
Include available project/job and operation/request IDs, CLI version, the command
and public error, expected behavior, and actions tried. Omit credentials, signed
URLs, and unnecessary input or log dumps. See the
[shared recovery and support guide](agent-skills/core/managed-projects.md#provisioning-and-job-failures).

Submit structured feedback to Ariax's engineering triage queue with
`ariax feedback` (linking a project with `--project` is optional; legacy
`ariax feedback <PROJECT_ID> --category ... --message "..."` syntax remains
supported). Supported types are `bug`, `agent-friction`, `docs-gap`,
`missing-capability`, `technical-support`, `feature-request`, and `other`, with
optional `--severity blocker|high|medium|low`, `--file`, `--message -` (stdin),
`--session`, `--command`, `--protocol`, `--tool`, `--failed-request-id`,
`--attach-last-error`, `--operation-id`, and `--dry-run`. Submitting requires a
write-scoped API key (`--dry-run` works offline without credentials) and returns
a trackable `feedback_id`, `fingerprint`, and `triage_status`. For direct
assistance, email support@ariax.bio with that `feedback_id`. Messages are
bounded to 8 KiB of UTF-8 text; client-side redaction automatically scrubs API
keys, tokens, query URLs, ≥60-character biological sequences / FASTA blocks, and
raw PDB/mmCIF coordinate blocks before submission. Set
`ARIAX_AUTO_FEEDBACK=ask|friction|off` (default: `ask`) to control agent
friction advisories and `ARIAX_TRACE_ID=<uuid>` to attach a low-cardinality
session correlation ID header (`X-Ariax-Session-Trace`). See the
[feedback guide](agent-skills/core/feedback.md), also available through
`ariax skills --reference feedback --read`.

To diagnose a job failure:

```bash
ariax status PROJECT_ID
ariax logs JOB_ID --list
ariax logs JOB_ID --log-ref logs/design_workers/WORKER.log --tail 200
```

The default log is a campaign/run summary. Use the returned worker `log_ref`
for detailed failures. Logs are bounded; increase `--tail` (up to 5000) or
retrieve the relevant saved log when a summary is insufficient.

Use `ariax results` to list available output files. `--path` selects an exact
file or directory; globs and partial prefixes are unsupported.

```sh
ariax results PROJECT_ID --path output/Trajectory --download ./results
```

Rerun the same download to resume. Add `--details` for additional diagnostic
fields. Download summaries report the local destination; BindCraft2 archives
use a project-specific filename. See [results and errors](agent-skills/core/managed-projects.md#results-and-errors)
for recovery and [SECURITY.md](SECURITY.md) for data handling.

## Repository structure

```text
ariax-cli/
├── bin/                 executable entry point
├── src/                 commands, API client, and local input preparation
│   └── commands/        one module per CLI command
├── test/                CLI integration helpers and scientific checks
├── agent-skills/
│   ├── SKILL.md         shared agent workflow
│   ├── skills/          protocol-specific guides
│   ├── examples/        starter job configurations
│   └── core/            raw REST fallback
├── .github/workflows/   CI and releases
└── install.sh           public GitHub-hosted installer
```

The CLI requires Node.js 20+. Its only optional runtime dependency integrates
with the operating system's credential store. See the contribution guide for
package integration checks.

See [CONTRIBUTING.md](CONTRIBUTING.md) to contribute. The CLI and agent skills
are available under the [Elastic License 2.0](LICENSE).

## Settings and result guides

Use `ariax runs PROJECT --json` for recorded job settings and
`ariax projects export PROJECT --output job.json` to save a reusable job spec.
Keep the original inputs separately; export does not download them. See
[recorded settings and reuse](agent-skills/core/recorded-settings.md).

Use `ariax candidates PROJECT --all --output candidates.json --json` to export
candidate metrics, sequences and structure paths. See
[candidate views and pagination](agent-skills/core/candidates.md).

For BindCraft2 properties, amino-acid preferences, saved structures and
continuation, use the [protocol guide](agent-skills/skills/ariax-bindcraft2/SKILL.md)
and [output guide](agent-skills/skills/ariax-bindcraft2/outputs.md).
