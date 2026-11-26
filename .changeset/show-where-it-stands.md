---
"@speekl/tasks": minor
---

`show` says where a task stands, for a person: a `last entry` line — who made the task's last log entry, how long ago, and its first line (`agent · 3h ago · handoff alice: IN_PROGRESS → PAUSED`), cut to the terminal's width when long — and, when the task has a `state.md`, a line that names it with its age and the command that prints it (``written 3h ago · `tasks resume <id>` prints it``). The JSON is unchanged.
