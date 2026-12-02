---
"@speekl/tasks": patch
---

The skill and the docs no longer offer `date +%s` as a session token for a session without harness hooks: two sessions started in the same second would share it, and with it each other's claims. A token is made once with `uuidgen`.
