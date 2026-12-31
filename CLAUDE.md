# CLAUDE.md: Recovery

A private, offline log for one person recovering from surgery: medicine timing with
rolling 24-hour totals, bowel plan, water, symptoms and notes.
What it does, and the phases: `SPEC.md`. Map of the code: `docs/ARCHITECTURE.md`.
Look: `DESIGN.md`. How a session runs: `docs/WORKFLOW.md`.
The rules shared by all of the owner's projects are in `.claude/rules/general.md`.
Where this file differs, this file wins.

At session start read `HANDOFF.md` if there is one, then the top of
`docs/ARCHITECTURE.md`. Nothing else until the work needs it.

## Rules for this repo

- **Real users.** The owner, on an iPhone, from the Home Screen icon, often tired, sore
  or half asleep. Judge every change by how it works then.
- **This repo is public.** Never commit a backup, an export, a real dose, a date, a name
  or a screenshot with real entries. Tests and samples use made-up data. Call the owner
  "the owner".
- **Dose rules live in `app/core.js` and nowhere else.** A change there needs a test in
  `tests/run.js` first, and the owner's OK. Never make a rule looser to silence a warning.
- **The app records. It never approves.** No text may say or hint that a dose is safe,
  due or needed. A passed mark means time has gone by.
- **Saved data is sacred.** The log is `recovery.log.v1` on the phone, and there is no
  other copy. Never rename that key or drop a field. `Core.clean` has to read every
  older log and backup.
- **Hosting.** GitHub Pages at https://chromedigi.github.io/recovery/, published from
  `main` by `.github/workflows/pages.yml`. **Merging to `main` is going live.**
- **The app is `app/`.** Everything the phone loads lives there, and everything in it is
  public.
- **Updates reach phones by themselves.** `tools/make-site.mjs` writes `sw.js` and
  `version.json` at every publish. Never write or edit those two by hand, and never add a
  version number that someone has to remember to change.
- **Unsaved work survives an update.** A new screen that holds unsaved work outside a text
  box must be covered by `window.appBusy` (see `app/update.js`).
- **After a merge, confirm it is live** before saying so: the publish succeeded, and
  `version.json` on the site shows the new commit.
- **Test like a phone.** `node tests/run.js`, `node tests/phone.cjs` and
  `node tests/update.cjs`, then look at screenshots at 393 by 852, light and dark.
- No packages, no trackers, nothing loaded from another website. The page's security line
  (CSP, in `index.html`) blocks it on purpose.

## Not building

- Anything that tells the owner a dose is OK, picks a dose, or nags to take one.
- Accounts, ads, analytics, or a copy of the log on a server.
- More than one person's log.

## Things that broke before

- Two publishers ran at once, and the old one put the old app back. After every merge, check
  the runs: "pages build and deployment" must not be there. If it is, Settings > Pages >
  Source isn't "GitHub Actions" yet.
- The first GitHub Pages build never started after Pages was switched on. A second push
  started it.
- A phone falls asleep with a sheet open. Anything that says "now" or "today" has to be
  worked out again when the app comes back (dose time, History, unsaved pain score).
- A one-tap Undo in History removed a dose from the night before without naming it. Undo
  names the change, asks when it isn't fresh, and can be put back.
- Warnings that only looked backwards missed a sedative logged after a backdated dose.
  Look 24 hours both ways.
- A double tap landed on the button a warning had just put there, and skipped the warning.
  Call `pause()` whenever a warning swaps the buttons.
- The app refused a pasted list of doses, because it only took its own backup format. When
  the owner brings data in the form they have it, read it, show what was understood, then save.
- An iPhone Home Screen app draws the clock and battery in white. On a light page they
  vanish, so `body::before` in `styles.css` keeps a dark strip behind them.

## Keep this file lean

A decision that should last: suggest a one-line addition. Remove lines that no longer
apply. This file loads in every session.
