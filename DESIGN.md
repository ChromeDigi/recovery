# DESIGN.md: Recovery

Calm and dark, one color per medicine. It must never look like a pharmacy ad or a game.
All values live in one place: the `:root` block in `app/styles.css`.
When a value changes, this file changes in the same commit.

## Colors
| Name | Dark | Light | Use |
|---|---|---|---|
| `--bg` | #000 | #f3f2ee | Page |
| `--card` | #101317 | #fff | Cards |
| `--ink` | #eceae5 | #1c1f23 | Main text, main buttons |
| `--soft` | #a3a8ae | #5b6168 | Second text |
| `--ty` | #86abd2 | #33608f | Tylenol |
| `--ox` | #d2ab6d | #855a12 | Oxycodone |
| `--ad` | #ac9cd0 | #66519a | Advil |
| `--du` | #8fb7a0 | #3a6b50 | Dulcolax |
| `--wa` | #72bcc1 | #1b6b72 | Water |
| `--al` / `--bad` | #e6b98a / #f0a096 | #6d4308 / #98281b | Caution / stop |

## Type
The phone's own system font. 17px body, countdowns 32 to 42px, nothing under 13px.

## Parts
Cards with 22px corners, sheets that slide up from the bottom, a three-part tab bar.
Things to tap are at least 44px, the dose buttons 60px.

## Do and don't
- Do: say how long and what time, both.
- Don't: animate, flash, or use color alone to say something is wrong.
