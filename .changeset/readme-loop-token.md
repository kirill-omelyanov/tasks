---
"@speekl/tasks": patch
---

The loop for an agent in the `.tasks/README.md` that `tasks init` and `tasks migrate` write carries the agent's name and the session token on every command. As printed before, only the claim had a token, so the `state` and the `pause` after it were refused the task they had just claimed. The text beside it says to look first at what the environment already carries, and to make the token with `uuidgen`. A tree keeps the README it has.
