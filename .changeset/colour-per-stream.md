---
"@speekl/tasks": patch
---

Colour is decided for each stream on its own: with stdout on a terminal and stderr redirected to a file, an error or a warning written to that file no longer carries colour codes, and a piped stdout stays plain while stderr on the terminal keeps its colour. `NO_COLOR`, `TERM=dumb`, `FORCE_COLOR` and `--json` behave as before.
