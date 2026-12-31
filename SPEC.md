# SPEC: Recovery

## What it is
A private log for recovering from surgery. It shows when each medicine was last taken, how
long ago, and how much adds up in any 24 hours, and warns before a total goes over a limit.
Everything stays on the phone.

## Who it's for
One person, the owner, on an iPhone, opened from the Home Screen. Often at night, tired or
in pain, so every routine entry has to take one or two taps.

## Features

### Medicine timing
Tylenol, oxycodone and Advil, each with one clock for all strengths, its time marks and a
rolling 24-hour total. Tylenol marks at 6 hours. Oxycodone at 4 and 6 hours after 5 mg, and
at 6 and 8 hours after 10 mg. Advil at 4 and 6 hours. All of it can be changed in Settings.
**Done when:** a logged dose shows the right marks, also after the phone was asleep.

### Stop and check
Early doses, duplicates, totals over a limit, and sedating medicines near oxycodone stop
before saving and say why, live, while the sliders move. "Don't log it" comes first.
**Done when:** an early dose can't be logged without seeing why it's early.

### Dulcolax, water, symptoms, notes
Daily Dulcolax count, water by the bottle, pain, bowel movements, sitz baths, other
medicines, notes.
**Done when:** each can be logged, corrected and undone.

### Today at a glance
A timeline of the next hours with every time mark, then a card per medicine with a countdown
ring, two columns on a phone and three on a wide screen. Light and dark, switched at the top.
**Done when:** the next mark of each medicine can be read without scrolling.

### Pill counter
Compares the oxycodone bottle with the log, to catch double or missing entries.
**Done when:** one extra logged dose shows up as "1 more than the log says".

### Trends
Pain next to doses, and a bar per day for each medicine, water, Dulcolax and pain.
**Done when:** tapping a bar shows that day in every tile.

### Questions for the surgeon
A list that goes along in the text shared with the surgeon.
**Done when:** an open question shows in that text.

### History, export and backup
Everything by day, filters, edit, undo, copy, text for the surgeon, CSV, JSON backup and
restore.
A plain list, one dose on each line, can be pasted in too. It shows what it read before adding.
**Done when:** a backup restores the same log on an empty phone, and a pasted list of doses adds
each one once.

### Updates by themselves
**Done when:** a change on `main` shows on the phone without the owner doing anything.

## Not in v1
- Syncing between devices or people: it would put the log on a server.
- Reading labels or checking interactions beyond the short list in `core.js`.

## Later
- Alarms at the time marks (planned, Phase 4): needs a small alarm service, because an
  iPhone web app can't set its own alarms while it is closed.

## Phases
- [x] Phase 1: the log, offline, on the Home Screen
- [x] Phase 2: rules, notes and updates by themselves
- [x] Phase 3: new look, sliders, Trends, pill counter, questions for the surgeon
- [ ] Phase 4: alarms

## Decisions
- 2026-12-30: Dose rules made stricter after a review: sedatives and NSAIDs are checked 24 hours both ways, many more medicine names count as sedating, totals with an unknown amount say "at least", and Tylenol, oxycodone or Advil typed as "Other medicine" points to its own card.
- 2026-12-30: New look chosen by the owner from samples: one color per medicine, countdown rings, sliders. Logging a dose is now two taps (it was one), because six Tylenol strengths don't fit a half-width card. The last strength is already picked.
- 2026-12-29: The log lives only on the phone. Owner: health details must not be in public code or on a server.
- 2026-12-29: Oxycodone pills taken within the first 5 mg mark of each other count as one bigger dose, and a smaller dose never shortens the wait after a bigger one. Safer reading of "switching strengths must not reset the clock".
- 2026-12-29: The Tylenol limit can be lowered but never raised above 4,000 mg, the general adult maximum.
- 2026-12-30: The owner is called "the owner" in these notes, because the repo is public.
- 2026-12-30: Alarms will say "mark" and "only if you need it", name the medicine, and stay silent for oxycodone from 11 PM to 7 AM unless changed.
