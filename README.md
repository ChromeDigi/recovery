# Recovery

A private, offline recovery log for iPhone: medicine timing with rolling 24-hour totals, Dulcolax, water, symptoms and notes.
Plain HTML, CSS and JavaScript. No accounts, no server, no tracking, no dependencies.

**This repo is public. Never commit a backup, an export or anyone's health details.** Logs live only on the phone (localStorage, with a second copy in IndexedDB).

- `core.js`: timing and safety rules, no screen code. Test with `node tests/run.js`.
- `app.js`, `styles.css`, `index.html`: the screens. `sw.js`: offline copy. Bump `V` there when any file changes.

Oxycodone spacing follows the strength. Pills taken within the first 5 mg interval of each other count as one dose, and a smaller dose never shortens the wait set by a larger one.

Not in this version: notifications, sync between devices, more than one person.
This app records what was taken. It doesn't approve doses.
