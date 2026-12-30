# DESIGN.md: Recovery

One color per medicine, big rounded cards, one clear number in each. Calm enough for 3 AM.
It must never look like a pharmacy ad or a game.
All values live in one place: the two `:root` blocks at the top of `app/styles.css`.
When a value changes, this file changes in the same commit.

## Colors
| Name | Dark | Light | Use |
|---|---|---|---|
| `--bg` | #07090b | #f7f6f3 | Page |
| `--sheet` | #12171a | #fff | Sheets and the tab bar |
| `--ink` | #f1efe9 | #15191c | Main text, main buttons |
| `--soft` | #a2aaaf | #566067 | Second text |
| `--ty` | #8db8e2 | #1f5d92 | Tylenol |
| `--tyb` | #13212e | #dcebf8 | Tylenol card |
| `--ox` | #e0b46a | #7f4e00 | Oxycodone |
| `--oxb` | #2a2010 | #fae8c8 | Oxycodone card |
| `--ad` | #b7a5e4 | #5a43a0 | Advil |
| `--adb` | #1f1a30 | #e8e2f8 | Advil card |
| `--du` | #93c4a6 | #235f3c | Dulcolax |
| `--dub` | #14251c | #dcefe2 | Dulcolax card |
| `--wa` | #6fc9cd | #07636a | Water |
| `--wab` | #0d2528 | #d3f0f0 | Water card |
| `--pa` | #eba394 | #a13a28 | Pain |
| `--pab` | #2b1a19 | #fbe0da | Pain card |
| `--otb` | #151b1f | #eceae4 | Everything else |
| `--al` | #f0c58f | #6b4100 | Caution text |
| `--albg` | #2c1f10 | #fdeacb | Caution box |
| `--bad` | #ffb0a4 | #8f1f12 | Stop text |
| `--badbg` | #3b1512 | #fbdcd6 | Stop box |

`--m-ty` and the other `--m-` colors are stronger versions for charts, so thin marks can be
told apart, also by color-blind readers. All text has a contrast of at least 4.5 to 1.

## Type
Figtree, one file on the phone. Page titles 28px, sheet titles 26px, countdowns 22px and
34px, body 16px, nothing under 13px. Numbers all have the same width, so countdowns don't
jiggle.

## Spacing, corners, shadows
Page edge 14px, 10px between cards. Corners: cards 26px, tiles 20px, buttons 17 to 20px,
sheets 32px. No shadows except the slider knob.

## Parts
- Timeline: one bar per medicine from now to its last mark, a pill at each mark (4h, 6h, 8h).
- Medicine card: name, last dose, ring to the next mark, mark times, 24-hour bar, Log a dose.
- Slider: 48px tall, tap or drag anywhere on it. An up-and-down swipe scrolls the page.
- Sheet: slides up, title in the medicine's color, main button in `--ink`.
- Stop box: amber, in the sheet itself, and then "Don't log it" becomes the main button.
- Two columns on a phone, three from 720px.

## Motion
Rings, bars and bottles ease to their new value, sheets rise 40px in 0.28 seconds. With
reduced motion on, nothing moves.

## Do and don't
- Do: say how long and what time, both.
- Do: name the thing in words. Color never carries a warning alone.
- Don't: flash, bounce, celebrate a dose, or use red for anything but stop.
