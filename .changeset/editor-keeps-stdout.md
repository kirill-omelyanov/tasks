---
"@speekl/tasks": patch
---

An editor opened by `tasks state --edit`, `tasks edit` or `tasks new --edit` no longer writes into a redirected stdout. When stdout is not a terminal — `tasks state <task> --edit --json | jq` — the editor is given stderr to draw on, so stdout carries the command's answer and nothing else; in a terminal the editor has the terminal as before.
