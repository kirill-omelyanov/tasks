---
"@speekl/tasks": patch
---

`claim --next` takes a task within the configured `scope` as `config.yml` is once the lock is taken: a scope changed while the command waited for the lock decides what it claims, where it used to claim a task chosen under the scope it had started with. `--scope` and `--all` stand as given.
