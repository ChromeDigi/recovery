# How a session runs

Small sessions that read the notes beat one huge chat: it is cheaper and makes fewer mistakes.
One session does one phase, or one group of related changes.

1. **Read** `CLAUDE.md`, `HANDOFF.md` if it exists (confirm the next step), the plan in `docs/plans/` if there is one, and the code it points to.
2. **Clarify.** One question if something is unclear, otherwise go.
3. **Big?** Look at similar apps, write the plan, wait for the OK.
4. **See the problem first.** Reproduce a bug before fixing it. Keep the "before" screenshot or number.
5. **Change.** The smallest change that does it. Small commits.
6. **Test.** Run the checks, look at screenshots at phone size, read your own changes again.
7. **Review.** For a phase or a big feature, a separate reviewer agent checks the work.
8. **Update the notes** in the same branch: `SPEC.md`, `docs/ARCHITECTURE.md`, `DESIGN.md`, `CREDITS.md`, whichever changed.
9. **Pull request, then a phone notification** saying what is ready and that it needs a "push".
10. **On "push":** merge, confirm it is live, say how to undo it.
11. **Cleanup check** after a phase. If `docs/CLEANUP.md` is missing, or its "Last audit" is 3 phases or 30 days old, offer `docs/cleanup-audit.md`: "Run it now" (Recommended), "Next session", "Skip this time".

## Handing over to a new chat

A new chat costs about 20,000 to 40,000 tokens to catch up, so switch only when it saves more. Whichever comes first:

- Under 150,000 tokens or half full: keep going.
- 150,000 to 300,000, or half to three quarters full: finish the step, then hand over.
- Over that: hand over now.
- Over 100,000 and the next task is unrelated: hand over.

Finishing a task is not a reason by itself. To hand over: put everything worth keeping into the notes, write `HANDOFF.md`, push it, and ask once: "Start a new chat" (Recommended) or "Keep going". The new chat reads `HANDOFF.md` first and confirms the next step. Delete the file once its work is done.
