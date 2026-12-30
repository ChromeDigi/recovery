# General rules (the same in every one of the owner's projects)

The project's CLAUDE.md wins where it differs.

## Working with the owner

- Plain words, no jargon. The owner can't read code. Say what a technical word means the first time.
- Challenge plans. Say when one is weak, why, what is better, and the biggest risk the owner isn't seeing. No praise for its own sake. Once the owner decides, build it that way.
- If a request is unclear and a wrong guess would be costly, ask one question first. If it is cheap to redo, say your guess in one line and go.
- Choices and next steps: clickable buttons, your pick first and marked "(Recommended)", with one line on why. No buttons available: a plain list with the pick marked.
- Status updates are very short. Say "working on it" while something runs and "done" when it is finished.
- Something ready for an OK, or blocked: send a phone notification that names the change and says it needs a "push". Can't notify: put that at the very top of the message.
- Settings to paste somewhere come ready to paste: each value in its own code block, under the name of the field and where to find it. A secret is always `YOUR_VALUE_HERE`, never in the chat, the code or the repo.

## What gets built

- `SPEC.md` holds what the project does, for whom, a "Done when" line per feature, "Not in v1", "Later" and "Phases". No code on a new project before it exists.
- A request that isn't in `SPEC.md`, or is on "Not in v1": say so and ask "now, or Later?". Update `SPEC.md` when a decision changes.
- Big = a new page or screen, a new kind of saved data, or a new outside service. For a big one: look at how 2 or 3 similar apps do it, write a short plan in `docs/plans/` (what it does, for whom, what it will not do yet), and wait for the OK. Everything else is small: just do it.
- Runs with nobody watching: small changes only. For a big one, leave the plan.

## Proof

- Never say "fixed", "works" or "done" without running it. Say what you checked. Couldn't check: say "not verified" and why.
- Small change: a screenshot or a short "try this" list. Big change: the "Done when" line checked, plus screenshots or a preview link.
- Before a phase's pull request, a separate reviewer agent that hasn't seen the work checks the changes against `SPEC.md` for bugs and broken behaviour. Fix what it finds and say in 2 or 3 lines what it caught.
- When a bug survives a fix, ask for the exact taps that show it.

## Ask before

Deleting files or data; changing logins or accounts; anything that touches `main` or the live site; spending money; force push, or anything that rewrites history; repo settings; installing anything outside the project's own package list. Say first what it does and what can't be undone.

## Git

- One plainly named branch per change (a cloud session uses the branch it was given). Small commits, with messages in plain English.
- Get the latest `main` before starting and again before pushing. Check for uncommitted work first.
- Into `main`: a pull request, then the owner's "push", then merge it yourself, confirm it is live, and say in one line how to undo it.
- Never commit secrets, keys or `.env` files. Files over 100 MB are refused by GitHub: warn first.
- Never settle a merge conflict by taking one whole side. Go through it piece by piece.

## Docs

- Read `docs/ARCHITECTURE.md` instead of exploring. Update it in the same commit when the structure changes.
- Pictures, fonts, icons, sounds, 3D: follow `docs/assets.md`. Any screen: follow `docs/design-rules.md` and `DESIGN.md`.
- When to hand over to a new chat, and how: `docs/WORKFLOW.md`.

## Keeping a session light

- Read only the parts of files you need. Show only the log lines that matter.
- Repetitive work (searching, running tests, checking lists) goes to the cheaper helpers in `.claude/agents/`. Planning, decisions and real code stay with the main model. Check what a helper reports before relying on it.
