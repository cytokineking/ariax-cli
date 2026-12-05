---
name: ariax-agent-access
description: Route protein design, structure prediction, and molecular workflows across Ariax managed protocols and Forge via the Ariax CLI.
---

# Ariax agent workflow

1. **Discover (no auth):** Run `ariax discover --query "<goal>" --json`, then read only the matched guide (`ariax skills PROTOCOL --read`, `ariax skills forge --read`, or `ariax forge catalog --tool TOOL --with-guide`). Managed and Forge settings differ even for shared engine names.
2. **Auth & secrets:** Check `ariax me --json`. If unauthenticated, ask the user to run `ariax login` in their terminal; never ask for, print, or inline API keys in argv, URLs, or job JSON.
3. **Spending & validation:** Check `ariax pricing --json` before allocating compute and stay within explicit user authorization. Run `ariax inputs prepare` + `ariax validate` before `ariax submit`. On Forge, set `--max-gpu-hours`, follow **Scratch → Curate → Pack → Finish** (`ariax forge pack`, then `ariax forge finish --wait`), and reconcile uncertain operations (`ariax operations`/`recover` or `ariax forge operations`/`recover`) before starting replacement work.
4. **Handoff & feedback:** Summarize with `ariax summary PROJECT --json` using the [handoff template](core/interpretation.md#standardized-handoff-template); computational pass ≠ wet-lab binding. For `ariax feedback`, follow consent mode (`ask`: show 1-line redacted preview before sending) and never include sequences, coordinates, signed URLs, or credentials.

References: [engine choice](core/engine-choice.md) · [managed](core/managed-projects.md) · [campaigns](core/campaigns.md) · [interpretation](core/interpretation.md) · [storage](core/storage.md) · [recovery](core/recovery.md) · [feedback](core/feedback.md) · [Forge](skills/ariax-forge/SKILL.md)
