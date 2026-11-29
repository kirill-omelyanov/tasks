---
"@speekl/tasks": patch
---

`hooks install` no longer takes a hook whose command holds a here-document (`<<`, `<<-`) for a tasks hook, even when the text it feeds names `tasks`: such a hook is another tool's, kept with `--force` too, and the tasks hook is added beside it.
