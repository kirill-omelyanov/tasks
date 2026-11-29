---
"@speekl/tasks": patch
---

A write that waits for the tree's lock acts on the task its argument named when the command started. `delete`, `archive`, `move`, `note`, `log` and `dep`/`after add` and `rm` no longer resolve a suffix a second time once they hold the lock, so a task that came to match the argument meanwhile is left alone, and one no longer at the id the argument resolved to is not found (exit 3).
