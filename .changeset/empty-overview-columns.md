---
"@speekl/tasks": patch
---

An overview (`list`, `ready`, `tree`, `mine`) prints the PRIORITY and LABELS columns only when some row has a value there, and the width they took goes to the title: with ids of 44 characters, a title at 100 columns keeps 25 characters where it kept 11. A priority other than `normal` and every label are shown as before, since one such row brings its column back.
