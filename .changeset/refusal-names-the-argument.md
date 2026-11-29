---
"@speekl/tasks": patch
---

A refusal for a task that is not found names the argument as it was typed, in every command. For an argument in a listed project (`peer:cod`), `details.argument` kept the alias in `show` and `move` and dropped it in `priority`, `delete`, `note`, `assign`, `defer`, `dep`, `log` and `state`, and `restore` dropped it from `details.id` and from its message; all of them carry it now, as the candidates beside them do. A project listed under two aliases is named in a refusal by the alias that was typed, not by the first; what a command prints on success names it as before.
