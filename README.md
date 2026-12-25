# Golden Path

**A local planner for long-form video research and editing.**

I built Golden Path around the moment I close a project for the night. A vague note like “keep editing chapter one” leaves me reconstructing yesterday's work. A useful handoff gives me evidence and the next question.

> **Finished** — Synced the two replay angles for the first river fight.
>
> **Next** — Rewind six seconds. Check what happened to the mid wave before the roam.

![Three replay research tasks arranged in the daily planner](preview/dashboard.png)

## A small detail that matters to editors

“Export a 9:16 video” should stay on the task list. “Check the replay at 9:16 AM” belongs on the calendar. “Timecode 00:19” points into a video. I added [test cases](tests/core.test.mjs) for all three so that changes to time parsing can be checked against real editing tasks.

## Run locally

Use Node.js 24 and npm. After startup, open [the local planner](http://127.0.0.1:4180/).

```sh
npm ci
npm test
npm start
```

In a second terminal, try recording a result and a next-day follow-up.

```sh
node scripts/gp.mjs add "Review the river fight" --dur 15min --pin
node scripts/gp.mjs done "Review the river fight" --result "Synced both angles" --follow-up "Check the wave tomorrow at 9:15 AM"
node scripts/gp.mjs review --local
node scripts/gp.mjs week
```

## Design decisions

- [Scheduling](public/core.mjs) distinguishes flexible tasks from fixed appointments. The original workflow uses Beijing time for day boundaries.
- [Edits and undo](public/changes.mjs) keep completion, results and follow-ups together. A failed batch leaves the previous state intact.
- [File storage](scripts/store.mjs) gives the browser and CLI a shared record. [Local reviews](scripts/generate-reviews.mjs) summarize recorded work.

The planner starts empty. The screenshot uses sample tasks. Personal records stay in the ignored `data/` directory.

---

**More from my creator portfolio**

[Mawo Match Insights](https://github.com/1665740435-Mantou/mawo-lol-insights) · [Orbit Desk Lab](https://github.com/1665740435-Mantou/orbit-desk-lab) · [Nuomi Esports News](https://github.com/1665740435-Mantou/nuomi-esports-template) · [Esports Editing Skill](https://github.com/1665740435-Mantou/esports-profile-edit) · [Esports Video Studio](https://github.com/1665740435-Mantou/esports-video-studio)
