---
"@speekl/tasks": patch
---

`tasks archive --resolved-before` judges each root once more inside the lock, by its `updated` stamp and by `archive_resolved_after_days` as `config.yml` has it then: a root resolved anew, or no longer old enough for a threshold that changed while the command waited, is left where it is, where it used to be archived by what the command had read before it waited.
