# Refactor

Started with item numbers, like "Refactor: CLEANUP.md items 1, 2 and 4". Run it between phases, with no unfinished work, on its own branch.

Goal: smaller code that is easier to read and does exactly the same thing.

- No bug fixes and no new features. A bug you spot goes to "Later" in `SPEC.md`.
- Don't change names, inputs or outputs that other files or the screens depend on. Never touch database data.

1. Read the files and what depends on them, starting from `docs/ARCHITECTURE.md`.
2. Not enough tests? Write ones that capture how it works right now, bugs included, and commit them first.
3. List the changes in plain words with a risk each. Buttons: "Low and medium only" (Recommended) or "All of them". High risk needs its own OK.
4. One change per commit. If one breaks something, undo that commit and try a smaller step.
5. Proof: tests before and after, every page loads, a search shows nothing points to what was removed, and before and after screenshots match.
6. Mark the items done in `docs/CLEANUP.md`.
