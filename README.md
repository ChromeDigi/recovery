# Recovery

A private, offline recovery log for iPhone: medicine timing with rolling 24-hour totals, Dulcolax, water, symptoms and notes.
Plain HTML, CSS and JavaScript. No accounts, no server, no tracking, no dependencies.

**This repo is public. Never commit a backup, an export or anyone's health details.** Logs live only on the phone (localStorage, with a second copy in IndexedDB).

- The app is in `app/`. What it does: `SPEC.md`. Map of the code: `docs/ARCHITECTURE.md`.
- Test the dose rules with `node tests/run.js`.
- A push to `main` publishes it, and phones update by themselves.

Oxycodone spacing follows the strength. Pills taken within the first 5 mg interval of each other count as one dose, and a smaller dose never shortens the wait set by a larger one.

Not in this version: alarms, sync between devices, more than one person.
This app records what was taken. It doesn't approve doses.
