---
"@speekl/tasks": minor
---

The skill lets an agent act as the person it works for without an instruction each time: when that person's `git config tasks.actor` names them and `git config tasks.delegate` lists the agent's name, the agent may use `--as <person>` in the work they asked of it. Every write an agent makes with `--as` is listed in its reply, so the person can review and undo it, and after a `state` write, which leaves no log entry of its own, the agent logs what the replaced `state.md` held. The agent runs each such command alone, `--as` right after `tasks`, so that in Claude Code two allow rules in the person's own settings admit it before auto mode's classifier judges it. `tasks hooks install` names those of the two rules the person's settings lack, with their name in them, and `delegation` in its JSON carries the same; it never writes them, and an agent whose delegated write is blocked tells the person the same two rules instead of trying another way.
