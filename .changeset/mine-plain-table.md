---
"@speekl/tasks": patch
---

For a person `mine` is a plain table like `list`: one line per task, without the task's last log entry beneath it, which with entries of several hundred characters buried the table. `last_entry` stays on every row of `mine --json`, where an agent's entry step and the SessionStart hook read it; a person reads an entry with `tasks show` or `tasks log <task>`.
