---
"@speekl/tasks": minor
---

No command drops an argument without a word any more. A command given more arguments than it takes (`tasks done a b -m "…"`, `tasks show a b`, `tasks ready x`) still does what it did, with the same exit code, and then names each argument it left on stderr (`! ignored b: done takes one task; run it once for each task.`); under `--json` the document carries them as `ignored`, on a success and beside `error` on a refusal, and stderr stays the error's alone. Refusing such an invocation as a usage error would be the better end state, but it changes the exit code of an invocation that works today: that is left for a major release.
