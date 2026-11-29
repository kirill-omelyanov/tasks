---
"@speekl/tasks": patch
---

An editor opened by `tasks state --edit`, `tasks edit` or `tasks new --edit` no longer writes into a redirected stdout. When stdout is not a terminal — `tasks state <task> --edit | less` — the editor is given stderr to draw on, so stdout carries the command's answer and nothing else; in a terminal the editor has the terminal as before. Under `--json` a stream that is not a terminal never receives a byte from the editor, so the document on stdout and the error document on stderr stay parseable: the editor draws on a stream of ours that is a terminal, else on the controlling terminal, else (its stdout) on stderr when that is a terminal, else into a pipe the command reads; what it printed there is dropped when it succeeds and its end is carried in the refusal as `details.output` when it fails.
