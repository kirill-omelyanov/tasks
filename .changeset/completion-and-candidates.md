---
"@speekl/tasks": minor
---

Typing a task's id. `tasks completion <zsh|bash|fish>` prints a completion script: Tab completes commands and options, task ids as the command line takes them (the id in full, or the shortest last names that resolve to one task; open tasks for most commands, resolved ones for `reopen` and `archive`, archive entries for `restore` and `purge`, `alias:` for listed projects), group paths for `new` and `--scope`, actors for `assign`, `handoff`, `--as`, `--assign` and `--actor`, and the priority levels. The call the scripts make, `tasks completion candidates -- <words…>`, reads the tree and writes nothing beyond the heartbeat of a known session. And when an argument matches no task, the answer, still exit `3`, names the tasks whose id contains what was typed, five at most, as the command line takes them (`peer:group/code` in a listed project), in every command; the JSON error carries them as `details.candidates`.
