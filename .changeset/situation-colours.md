---
"@speekl/tasks": minor
---

Overviews colour a situation by what the row asks of its reader, and emphasise what is on the caller. A row that waits on the calling actor (`waiting for <you>`, `assigned <you>`) has its words in bold, in every overview. `closable` is cyan as `ready` is, `backlog` and `parked` are dimmed as `cancelled` is, and `blocked` is bright red instead of red, which a dark background leaves too dim to read; `working` stays yellow and `done` green. A label that reports trouble with a claim (`orphaned 3d`, `liveness unknown`) carries the `!` of a warning, in the text with or without colour, and `urgent` and `high` are bold in PRIORITY. `dep list` answers `no` in bright red, and `actors` flags a name the roster lacks with `!` instead of printing the phrase in yellow. `--json` is unchanged.
