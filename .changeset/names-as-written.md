---
"@speekl/tasks": patch
---

An unquoted actor name YAML reads as a number or a boolean (`007`, `True`) is refused in every `config.yml`, as documented. A file that carried a YAML tag of its own somewhere (`session_timeout_minutes: !!int 30`) let such a name through as `7` or `true`, a name nobody typed.
