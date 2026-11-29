---
"@speekl/tasks": patch
---

A command interrupted while it holds the tree's lock (`SIGINT`, `SIGTERM`, `SIGHUP`) now removes its lock before it ends by that signal, so the next command does not wait out the ten seconds after which a dead holder's lock is reclaimed; a process killed outright still leaves its lock to that rule.
