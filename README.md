# Ariax CLI

Command-line interface for [Ariax Bio](https://www.ariax.bio) to prepare structure inputs, run managed protein-design campaigns or Forge GPU sessions, monitor progress, and download results (`Node.js >= 20`, zero runtime npm deps).

[Website](https://www.ariax.bio) · [Docs](https://www.ariax.bio/docs) · [API keys](https://www.ariax.bio/settings/api-keys) · [Pricing](https://www.ariax.bio/pricing) · [Support](https://www.ariax.bio/contact)

## Workflows

| Workflow | Scope | Agent guide |
| --- | --- | --- |
| **BindCraft v1.5** | De novo miniproteins and linear alpha-helical peptides | [ariax-bindcraft](agent-skills/skills/ariax-bindcraft/SKILL.md) |
| **BindCraft2** | Miniproteins, peptides, VHHs, scFvs, Fabs, ARPs, oligomers, multidomain | [ariax-bindcraft2](agent-skills/skills/ariax-bindcraft2/SKILL.md) |
| **BoltzGen** | Miniproteins, VHHs, linear/cyclic peptides, helicons, small-molecule binders | [ariax-boltzgen](agent-skills/skills/ariax-boltzgen/SKILL.md) |
| **PXDesign** | Diffusion-designed miniprotein binders | [ariax-pxdesign](agent-skills/skills/ariax-pxdesign/SKILL.md) |
| **ESMFold2-pipeline** | Miniproteins, VHHs, and scFvs with Protenix v2 validation | [ariax-esmfold2-pipeline](agent-skills/skills/ariax-esmfold2-pipeline/SKILL.md) |
| **Forge** | Explicit GPU sessions for custom/composed native tool pipelines | [ariax-forge](agent-skills/skills/ariax-forge/SKILL.md) |

## Install & upgrade

Requires [Node.js 20+](https://nodejs.org/). Install the latest GitHub build or the stable npm release:

```sh
# Latest GitHub main build
curl -fsSL https://raw.githubusercontent.com/cytokineking/ariax-cli/main/install.sh | sh

# Latest stable npm release
npm install --global ariax-cli@latest
```

Check version/channel and update or switch channels without losing credentials:

```sh
ariax --version
ariax upgrade --check
ariax upgrade                       # Update on current channel
ariax upgrade --channel npm         # Switch to stable npm release
ariax upgrade --channel github      # Switch to latest GitHub main
```

Set `NO_UPDATE_NOTIFIER=1` to disable daily update notices in CI.

## Authentication

Create a key at [ariax.bio/settings/api-keys](https://www.ariax.bio/settings/api-keys), then connect:

```sh
ariax login                         # Hidden prompt; saves to OS keychain
ariax me                            # Verify active account and balance
ariax logout                        # Remove local saved credential (does not revoke key)
```

For CI/automation, inject `ARIAX_API_KEY` (overrides saved login) or pass stdin via `ariax login --with-token`. `--api-key` is intentionally omitted to avoid shell-history leaks.

## Quickstart

```sh
# 1. Choose a protocol or Forge tool
ariax discover --query "nanobody binder to target PDB" --json
ariax schema boltzgen --example vhh --output job.json

# 2. Inspect and prepare inputs locally (no API key required)
ariax inputs inspect --input ./target.cif -f job.json --json
ariax inputs prepare --input ./target.cif -f job.json --output ./prepared --json

# 3. Validate without billing, then submit (starts billable compute)
ariax validate -f ./prepared/job.json --input ./prepared/input.cif
ariax submit -f ./prepared/job.json --input ./prepared/input.cif --name my-run --wait

# 4. Inspect and download results
ariax summary <PROJECT_ID> --json
ariax candidates <PROJECT_ID> --view final --json
ariax results <PROJECT_ID> --download ./results
```

## Help, agent skills & exit codes

- `ariax help [command]` lists commands and flags.
- Exit codes — `0` success, `1` usage / config error, `2` authentication failure, `3` authorization failure, `4` not found, `5` validation failure, `6` payment / credit rejection, `7` conflict, `8` rate limited, `9` network / timeout failure, `10` server failure, `11` remote command failed, `130` interrupted.
- `ariax skills --list` / `ariax skills install --target claude|codex` — [bundled agent guides](agent-skills/SKILL.md).

See [CONTRIBUTING.md](CONTRIBUTING.md), [SECURITY.md](SECURITY.md), and [LICENSE](LICENSE).
