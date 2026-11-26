---
"@speekl/tasks": minor
---

`tasks` with no command, inside a tree it can read, prints a short screen on stdout in place of the help: who you are there and four counts — on you, in work, ready to take, backlog — each the number of rows its command would show you (`mine`, `list --working`, `ready`, `list --backlog`), then the commands to go on with. Where no tree can be read (none found, a v1 or newer tree, an invalid `config.yml` or identity) it prints the help as before, on stderr, with a line saying why, and exits `0`. The top-level help is grouped by purpose — look, plan, work, keep, set up, harness — with one short line per command instead of each command's full description in registration order; `tasks <command> --help` is unchanged. The screen has no JSON form, and `tasks --json` stays a usage error.
