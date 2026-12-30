# Design rules

`DESIGN.md` holds this app's look. This file explains how to make it and use it. For buying fonts, icons, photos or templates, follow `docs/assets.md`.

## 1. Making DESIGN.md
- The app already has a look: write `DESIGN.md` from the real values in the code. Don't redesign it.
- Starting fresh, or the owner wants a new look:
  1. Ask whether to buy a template or UI kit. Show the best free and paid options. A bought template is the base.
  2. Ask for 1 to 3 websites or apps whose look the owner likes. Study them with the taste skill (by Senlin, https://github.com/senlindesign/taste-skill; read it before installing, and ask first) or with screenshots. Save the notes in `docs/design/`.
  3. Show a short summary and one sample screen before using it everywhere.

## 2. Using DESIGN.md
- Other sites are inspiration, not something to copy. Never leave another company's name, logo or signature color in the app.
- Something `DESIGN.md` doesn't cover: design it to match, then add it there.
- Colors, fonts and spacing live in one place (CSS variables or a theme file).

## 3. Phone rules, learned the hard way
- Touchscreens have no hover. Pressed feedback is `:active`, or a class added for a moment on tap.
- Text in an input is at least 16px, or the iPhone zooms the page.
- Things to tap are at least 44 by 44 px. Two things that look apart can still overlap: check with `document.elementFromPoint`.
- Keep clear of the notch and the home bar: `env(safe-area-inset-top)` and `env(safe-area-inset-bottom)`.
- An entrance animation that holds its last frame (`both` or `forwards`) silently kills pressed and hover effects on the same element. Use `backwards`.
- Use the weakest CSS selector that works. A stronger one can switch off pressed and focus states with no error.
- Measure, don't only look: sizes, colors and overlaps can be wrong in a screenshot that looks fine.
- Making something faster must not change how it looks. If it has to, ask first, with the numbers.
