# Architecture: Recovery

Read this instead of exploring. Keep it short and current.

## Shape
Plain HTML, CSS and JavaScript. No framework, no build step, no packages. Data is stored
only on the phone.

## Files
```
app/                 what the phone loads (public)
  index.html         the page shell and the security line (CSP)
  core.js            timing and safety rules, reading and cleaning a log. No screen code
  app.js             screens, saving, exports, taps
  styles.css         the look
  update.js          from the starter kit: brings in new versions
  manifest.webmanifest, icons/
tests/run.js         the rules in core.js (fast, no browser)
tests/update.cjs     acts like a phone: do updates arrive, is anything lost
tools/make-site.mjs  from the starter kit: makes _site, sw.js and version.json
.github/workflows/pages.yml   tests, then publishes _site
```

## Where things are
- Time marks: `marks` and `hoursFor` in `core.js`. 24-hour totals: `rolling`, `projected`, `fitsAt`.
- Reasons to stop before saving: `checks` in `core.js`, shown by `store` in `app.js`.
- Saving: `persist`, `change` and `doUndo` in `app.js`. Every change goes through `change`.
- Everything tappable has `data-a="name"`, and `A.name` in `app.js` is what it does.
- Exports: `text`, `csv`, `give`. Restore: `readBackup`.

## Data
One object, `{v, rev, settings, entries, water}`, written at once to localStorage
`recovery.log.v1` and copied to IndexedDB `recovery` / `kv` / `log`. On launch the one with
the higher `rev` wins. `recovery.undo.v1` holds the last 8 versions for Undo.
Anything loaded goes through `Core.clean`.

## Publishing and updates
A push to `main` runs `tests/run.js`, then `tools/make-site.mjs`, which copies the app to
`_site` and writes `sw.js` (build name plus a checksum per file) and `version.json`.
`update.js` in the page checks for a new `sw.js` when the app opens, when someone comes
back to it, and every hour. The new version downloads in the background and is switched to
when nothing would be lost (`window.appBusy`, half typed text).

## Gotchas
- The old app's files are still at the top of the repo, on purpose, for one step: if GitHub Pages is
  still set to "Deploy from a branch", they keep the site up. Delete them once a publish by
  `pages.yml` is confirmed live.
- The Home Screen app and Safari keep separate logs.
- The other app at chromedigi.github.io deletes every saved file set on the address when it
  updates, this app's too. The log isn't in there. `refill` in `sw.js` (added to the kit's
  `make-site.mjs`) downloads missing files again on the next open with a connection.
- `sw.js` still deletes `recovery-v1`, the saved files of the version before updates were
  automatic. Safe to remove once every phone has opened a newer one.
