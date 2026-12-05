# Capability discovery

Use `ariax forge catalog --task TASK --json` (`binder-design`, `antibodies`, `molecular-prediction`, `sequence-optimization`, `validation-search`), then inspect one tool/model/mode and its guide in a single call:

```sh
ariax forge catalog --tool TOOL --model MODEL --mode MODE --with-guide --json
```

Model-specific modes appear under `models[].modes`; tool-level modes appear under `modes`. Read `resources` for hardware floors and component license notices (source, weights, and databases can carry distinct terms). Browse guides in the [tool index](capabilities/matrix.md).
