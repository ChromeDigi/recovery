# Cleanup audit

Report only. Don't delete or change anything. Run it between phases, with no unfinished work.

1. Run tools first instead of reading every file. JavaScript or TypeScript: `npx knip`. Other languages: the closest match.
2. Use cheaper helpers to check what the tools flag, plus repeated logic, unused screens, overcomplicated code and abandoned files.
3. For every item, check that it isn't used in a way scanners miss: loaded by name while running, asset paths, routes, database collections, config.
4. Code only. Never suggest deleting database data.
5. Write the findings in `docs/CLEANUP.md` as numbered items: what it is, why it isn't needed, what removing it improves, and the risk (low, medium, high). Skip items already listed and remove the ones marked done.
6. At the top of that file put "Last audit: [today's date], after phase [number]."
7. Show the top 5 in plain words, then buttons: "Clean up the low-risk ones" (Recommended), "Pick one by one", "Just keep the report".
