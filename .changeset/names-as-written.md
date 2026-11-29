---
"@speekl/tasks": patch
---

An unquoted actor name YAML reads as a number or a boolean (`007`, `True`) is refused in every `config.yml`, as documented. Three things let such a name through as `7` or `true`, a name nobody typed: a YAML tag of the file's own somewhere (`session_timeout_minutes: !!int 30`), two keys of another mapping that read alike as text (`010` and `"010"` under `docs`), and the same name in quotes beside it (`007` and `"007"`). Each name is now judged by its own key, so nothing else in the file decides whether it is checked. A tree that loaded that way needs the name quoted once: `"7"` keeps the actor its tasks already name, `"007"` is the name as it was written.
