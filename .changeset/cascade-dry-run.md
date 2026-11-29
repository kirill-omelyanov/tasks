---
"@speekl/tasks": minor
---

`cancel`, `defer` and `schedule` take `--dry-run`: everything the real run does before its first write happens (the session's heartbeat, the tree's lock with its wait and its `locked` refusal, the re-reading of the tree inside it, every check), then nothing is written into the tree (not even `index.md`), and the tasks the cascade would reach are named before anything happens. A dry run exits with the code the real run would have. When that would succeed it prints what would change (`--json`: the task object as it stands plus `dry_run: true`, `cascaded`, and `dependents` for `cancel`); when it would be refused it is the same refusal, and one met once the task's status allows the command (authorization, a `BACKLOG` ancestor, a live claim beneath) carries `cascaded` in its `details` — a cascade stopped by a live claim is exit `4`, `cascade-claim`, with `claims` as before.
