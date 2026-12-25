# Golden Path

**A local planner for long-form video research and editing.**

**[Source license and exclusions](LICENSING.md)** — MIT covers the listed planner, server, CLI and tests. GSAP retains its own Standard License. Icons, artwork, audio and planner data are excluded.

## Try a handoff in a disposable planner

Use Node.js 24 and npm from this directory.

```
npm ci --ignore-scripts
npm run build
npm test
npm run example
```

The build checks browser and server scripts and the local GSAP dependency. The [example](examples/handoff.mjs) starts a temporary planner, finishes a camera comparison, creates a follow-up, and generates a local review. Expect `weeklyCompletions` to be 1, `review` to be `local` and one next-day item. It removes the temporary folder when finished.

## Keep a local planner

Run `npm start` and open [the planner](http://127.0.0.1:4180/). The server and CLI share `data/` by default. To use another directory, set `GP_DATA_DIR` to the same absolute path in both terminals. `GOLDEN_PATH_PORT=0` selects an available local port. Read the actual URL from the console. Set `GP_AUTO_REVIEW=0` to turn off scheduled reviews.

In a second terminal, preview a batch or save a task. The first command below is a dry run. Later commands save changes.

```
node scripts/gp.mjs batch "Mark the replay" "Check the lane" --dry-run
node scripts/gp.mjs add "Review the river fight" --dur 15min --pin
node scripts/gp.mjs done "Review the river fight" --result "Synced both angles" --follow-up "Check the wave tomorrow at 9:15 AM"
node scripts/gp.mjs review --local
node scripts/gp.mjs week
```

Use `list --json` to find an ID if a keyword matches more than one task. An ambiguous edit exits with code 2 and preserves the saved state. Times and date boundaries use Beijing time.

I built Golden Path around the moment I close a project for the night. A vague note like “keep editing chapter one” leaves me reconstructing yesterday's work. A useful handoff gives me evidence and the next question.

> **Finished** — Synced the two replay angles for the first river fight.
>
> **Next** — Rewind six seconds. Check what happened to the mid wave before the roam.

![Three replay research tasks arranged in the daily planner](preview/dashboard.png)

## A small detail that matters to editors

“Export a 9:16 video” should stay on the task list. “Check the replay at 9:16 AM” belongs on the calendar. “Timecode 00:19” points into a video. I added [test cases](tests/core.test.mjs) for all three so that changes to time parsing can be checked against real editing tasks.

## Design decisions

- [Scheduling](public/core.mjs) distinguishes flexible tasks from fixed appointments. The original workflow uses Beijing time for day boundaries.
- [Edits and undo](public/changes.mjs) keep completion, results and follow-ups together. A failed batch leaves the previous state intact.
- [File storage](scripts/store.mjs) gives the browser and CLI a shared record. [Local reviews](scripts/generate-reviews.mjs) summarize recorded work.

The planner starts empty. The screenshot uses sample tasks. Personal records stay in the ignored `data/` directory.

## Project notes

[Contributing](CONTRIBUTING.md) · [Security](SECURITY.md) · [Version and roadmap](ROADMAP.md) · [Licensing and attribution](LICENSING.md)
