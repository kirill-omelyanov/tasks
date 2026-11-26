---
"@speekl/tasks": minor
---

Writing a task's definition from the command line. `tasks edit <task>` opens the body of `task.md` in `$VISUAL`/`$EDITOR` and writes back what the editor saved: the frontmatter is not edited, `updated` is set, and the write is refused with `body-changed` when the body changed meanwhile, the edit kept in a file the error names. `tasks new` takes `--description <text>`, written under `## Description`, and `--edit`, which opens the new task's body in the editor. `new` also says what to type: one argument that is no path is answered as a missing path, with an example made from the title; a path that ends with `/` stays an error and proposes the full path whose last name comes from the title; an invalid path is answered with the rule in words beside the pattern; the confirmation prints the path of `task.md`.
