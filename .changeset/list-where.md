---
"@speekl/tasks": minor
---

`tasks list` takes `--where <key>[=<value>]`, which keeps the tasks that carry that key of the project's own, or carry it with that value: `tasks list --all --local --where branch=$(git branch --show-current) --json` tells a hook the task of the branch it is on. A value compares as text with a single value, so a hand-written `pr: 12` and a `pr: "12"` written by `tasks set` both match `--where pr=12`, and `true`, `false` and `null` match by those words; a list or a mapping matches only `--where <key>`. The option repeats, and every one must hold; like `--priority` and the time bounds it narrows what the situation filters select, and `list` keeps the configured `scope`. A defined field or a name that is not a key is a usage error, and the JSON keeps its shape. Completion offers the keys `custom_fields` lists, or else the keys the tree's tasks carry.
