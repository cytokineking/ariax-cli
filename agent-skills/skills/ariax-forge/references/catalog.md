# Choose Forge tools

Read with `ariax skills forge --reference catalog --read --json`. Start with
the experiment's required inputs and outputs; use the
[tool index](../tools/capabilities/matrix.md) for individual usage guides.

| Need | Selection guide |
| --- | --- |
| Generate a binder or conditioned design | [Design tools](../tools/capabilities/matrix.md): compare modality, design mechanism, fixed regions, chemistry and required downstream stages. |
| Predict a defined structure or complex | [Prediction tools](../tools/capabilities/matrix.md): match molecule types, MSA/template needs, restraints and checkpoint choice. |
| Redesign or score sequences | [Sequence tools](../tools/capabilities/matrix.md): distinguish backbone-conditioned design, sequence likelihood and learned stability estimates. |
| Assess, search or compare existing candidates | [Validation and search](../tools/capabilities/matrix.md): choose confidence, geometry, energy, reference comparison or database search for the actual question. |
| Compose stages or incorporate experimental results | [Campaign and workspace guides](../tools/capabilities/matrix.md): preserve candidate identity, native rejection and explicit review points. |

Discover current account-visible choices with
`ariax forge catalog --task TASK --compact --json`, then fetch
`ariax forge catalog --tool TOOL --model MODEL --json` for that model's modes
and resources. Copy model IDs from the compact result, and add `--mode MODE`
for a listed mode. Omit `--model` for tools without model IDs. Use
`capabilities.guide` with
`ariax skills forge --tool GUIDE --json` to locate the guide, relevant references
and examples. [Capability discovery](../tools/capabilities.md) explains the
fields and limits.

Check `ariax pricing --json` and workload-specific resource requirements before
allocating compute. Null resource minima remain unknown. For tools with
selectable backends or optional licensed assets (such as `freebindcraft`
supporting PyRosetta-free `tmol`/`openmm` defaults alongside separately
authorized `pyrosetta`), inspect `ariax forge catalog --tool TOOL --json` for
current modes, assets, and license terms. A managed protocol's settings and
native Forge scope are separate; compare
[execution models](../../../core/engine-choice.md) when either might fit.

Require ready tools and inputs, inspect native output and rejection records,
then use the [project file and resume flow](../outputs.md) before closing compute.
After a lost acknowledgment, reconcile the original command/session ID through
the [Forge recovery guide](recovery.md). For a human pause,
follow [Forge recovery](recovery.md).
**Resume workspace** starts a same-project session to inspect and use, while
**Allow agent to resume later** leaves compute stopped until an authorized agent
resume. Do not automatically replay science.
