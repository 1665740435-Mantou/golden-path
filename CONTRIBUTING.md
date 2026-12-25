# Contributing to Golden Path

Use Node.js 24. Run `npm ci --ignore-scripts`, `npm run build`, `npm test` and `npm run example`. The build parses the source scripts and checks for GSAP. Browser files are served directly. Keep `public/gsap.min.js` out of changes.

## Preserve the planner record

- Put new clock and duration cases in `tests/core.test.mjs`. Include a timecode, an aspect ratio and a valid appointment. Use explicit Beijing dates for rollover cases.
- Exercise storage through `tests/entry.test.mjs`. Point GP_DATA_DIR at a fresh temporary directory, set GOLDEN_PATH_PORT to 0 and disable automatic review. Check what the other client sees after a CLI write.
- For dry runs, ambiguous keywords and failed batches, compare the saved bytes before and after. For handoffs, assert the next day's inbox and weekly totals as well as the completed item.

When the schema changes, describe how an existing state file will be migrated and how a backup can be restored. Use synthetic records. Never include the local data directory or sync queue.

## Review and rights

Use a focused branch. Explain the observed problem, why the fix works and which checks you ran. Add only material you have permission to contribute. Identify the author, source and terms for any new file or dependency. Keep existing notices. Follow [the file-level license list](LICENSING.md) and use [private reporting](SECURITY.md) for sensitive issues.
