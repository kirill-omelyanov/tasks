---
"@speekl/tasks": patch
---

In a terminal, `list`, `tree`, `ready` and `mine` no longer cut every title to a dozen characters because one row has a long `blocked by` list, and no longer wrap their rows in a window too narrow for the table. What says least gives way first: a list of tasks names fewer of them and counts the rest (`blocked by stable-keys and 2 more`), down to the count alone (`blocked by 3 tasks`), while `show` names them all; then the situation, the title and the labels give way together, the widest first, down to 40, 24 and 20 columns, so that no one long cell costs every row its title. Ids, ages and priorities never give way, and a row still wider than the window is cut at its edge instead of wrapping. Piped output and `--json` are never cut, as before.
