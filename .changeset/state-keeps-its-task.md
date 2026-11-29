---
"@speekl/tasks": patch
---

`tasks state` writes only to the task it was given. A task moved away while standard input was read or the editor was open, with another task created at its path meanwhile, is refused as not found (exit 3, `details.kind: "task-replaced"`) instead of the newcomer's `state.md` being written; under `--edit` the text is kept in a file the error names.
