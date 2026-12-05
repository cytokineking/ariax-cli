# Ariax agent guides

Bundled with `ariax-cli`. Discover routes and read guides via the CLI:

```sh
ariax discover --query "<goal>" --json
ariax skills --read --json
ariax skills install --target all --dry-run
ariax skills PROTOCOL --read --json
ariax forge catalog --tool TOOL --with-guide --json
```

See [SKILL.md](SKILL.md) for the shared workflow and `agent-skills/examples/` for starter job configs (validate against the live schema before submission). Licensed under the Elastic License 2.0.
