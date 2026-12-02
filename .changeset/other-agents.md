---
"@speekl/tasks": patch
---

The `.tasks/README.md` that `tasks init` and `tasks migrate` write points an agent at the agent protocol and says what it does itself without harness hooks: name itself with `TASKS_ACTOR`, pass one session token, enter with `tasks mine`, keep its claim live, write `state.md` before a turn ends, leave through `pause`, `handoff` or `done`, and use `--force` and `--as` only as the protocol allows. A tree keeps the README it has. The harness guide gains a section on agents other than Claude Code. The skill says that its reference files are in `reference/` beside it, for an agent whose harness puts no path in place of `${CLAUDE_SKILL_DIR}`.
