---
"@speekl/tasks": minor
---

A task created over a group by mistake can be taken back. `tasks new` says so when the path was a group that holds tasks (`! ops/payments was a group: the 2 tasks in it are now its children`) and names the way back; `tasks delete <task> --keep-children` removes a never-worked task alone — its `task.md` and `log.md`, with a `design.md` or `plan.md` of its own — and leaves the directory, a group again, with every task in it and any other file untouched, whether or not anything lies beneath (its JSON adds `kept`); the directory goes only when nothing is left in it. The refusal of a plain `delete` over tasks names that flag, and a refusal that points at `tasks cancel` now lists the tasks its cascade would cancel.
