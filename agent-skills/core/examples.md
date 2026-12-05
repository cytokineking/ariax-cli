# Small examples and fixtures

Starter configs live in [`agent-skills/examples/`](../examples/) and are printable offline via `ariax schema <protocol> --example [TYPE]`.

- Example counts (1 design) are configuration smoke checks, not production sizing.
- **Synthetic CA-only fixtures (`examples/fixtures/synthetic-target.{pdb,cif}`) test parsers only — never launch scientific campaigns against them.** Replace target, epitope, sequence, counts, and GPU policy for the authorized experiment.
- BindCraft2's cyclic-peptide example keeps explicit `lengths: [8, 14]`; omit `confidence_floor` / `mutate_gate_draws` unless overriding defaults. Prefer canonical `hard_target` / `large_complex` over legacy `initial_guess` / `bigbang`.

## Safe scripted output

Capture stdout, stderr, and the CLI exit code before invoking a JSON parser (never pipe `submit` or `recover` directly into a parser that could mask exit status):

```sh
if ariax protocols --json >protocols.json 2>protocols.stderr; then cli_exit=0; else cli_exit=$?; fi
[ "$cli_exit" -eq 0 ] && node -e 'JSON.parse(require("fs").readFileSync(process.argv[1],"utf8"))' protocols.json
```
