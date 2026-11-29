---
"@speekl/tasks": minor
---

`migrate --dry-run` now takes the tree's lock as the real run does, performs every check inside it and reports what the migration would do, the refusals included (a busy lock's too), without writing anything into the tree: the lock is released and a `.locks/` it had to create is removed again; the JSON carries `dry_run: true`. From a v2 tracker migrating a listed project the preview includes the references other trees hold into it; from the v1 tree itself it says they are not previewed.
