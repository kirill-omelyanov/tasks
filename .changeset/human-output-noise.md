---
"@speekl/tasks": patch
---

The human output drops what a reader never needs: `resume` prints the last log entry as its text followed by the author and the age in parentheses (`claim: TODO → IN_PROGRESS  (tom, 8d)`), the entry's further lines beneath, `log --since` and `tasks log <task>` head each entry with its time and author without the session token, `tasks log <task> "<text>"` confirms with the text it wrote, and a takeover names the superseded claimant with the age of its last heartbeat instead of its token and timestamp. The JSON and `log.md` carry every token and timestamp as before.
