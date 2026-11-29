---
"@speekl/tasks": minor
---

A tree may name its owners: `owners: [alice]` in `config.yml`. An owner may do what the assignee of an ancestor may — any transition and every other write — on any task that no live or unknown claim protects, so a person who assigns a task to the agent can still change its priority, defer, unassign, close or claim it without `--force`. Nothing else changes with the key: an owner holds nothing, `ready` and `mine` answer as before, and a live claim stays protected. An owner is a person, listed under `actors` when the tree has a roster; `owners: [agent]` (whatever type the roster gives the name), an actor of `type: agent` or an unlisted name is a usage error. `tasks actors` marks the owners, and its JSON rows carry `owner` in a tree that names any. A tree without the key behaves as before; an older CLI refuses a tree that carries it, as it refuses any configuration key it does not know.
