# Licensing and attribution

Copyright (c) 2026 1665740435-Mantou

The copyright holder licenses the original project code in the files listed below under the [MIT License](LICENSES/MIT.txt), subject to the exclusions on this page. This includes earlier and newly added code, whether written directly or with AI assistance, to the extent the holder has the right to license it.

The list applies even where a file has no SPDX header. A listed file can contain excluded material. Include the MIT copyright and permission notice with copies or substantial portions of the covered code. Preserve all existing notices.

## Covered source files

Paths are relative to the repository root. Only the listed paths are included.

### Server, storage, commands and build check

- [`server.mjs`](server.mjs)
- [`scripts/check-build.mjs`](scripts/check-build.mjs)
- [`scripts/generate-reviews.mjs`](scripts/generate-reviews.mjs)
- [`scripts/gp.mjs`](scripts/gp.mjs)
- [`scripts/store.mjs`](scripts/store.mjs)

### Planner, synchronization and presentation

- [`public/app.mjs`](public/app.mjs)
- [`public/appearance.js`](public/appearance.js)
- [`public/changes.mjs`](public/changes.mjs)
- [`public/controls.mjs`](public/controls.mjs)
- [`public/core.mjs`](public/core.mjs)
- [`public/focus.mjs`](public/focus.mjs)
- [`public/motion.mjs`](public/motion.mjs)
- [`public/render.mjs`](public/render.mjs)
- [`public/sound.mjs`](public/sound.mjs)
- [`public/sync.mjs`](public/sync.mjs)
- [`public/views.mjs`](public/views.mjs)

### Interface structure and styles

- [`public/components.css`](public/components.css)
- [`public/desk.css`](public/desk.css)
- [`public/index.html`](public/index.html)
- [`public/responsive.css`](public/responsive.css)

### Example program and tests

- [`examples/handoff.mjs`](examples/handoff.mjs)
- [`tests/core.test.mjs`](tests/core.test.mjs)
- [`tests/entry.test.mjs`](tests/entry.test.mjs)

## Scope limits

Files outside the list receive no new license here. This includes the documentation, repository metadata, CI workflows and JSON configuration. Third-party and unverified external code, dependencies, data and fixtures, identity marks, fonts, artwork, images, audio, video and other media are excluded even when embedded in a listed file. MIT covers the test logic. Test inputs and generated media stay outside the grant.

Imports, builds and bundled copies do not extend this grant. Existing licenses and copyright notices continue to apply. No trademark or endorsement rights are granted.

## Planner content and artwork

- Exclude `public/icons.mjs` and `public/landscape.mjs` in full. The icon paths and landscape artwork have no separate clearance record here.
- Exclude `public/mark.svg`, `preview/dashboard.png` and all of `public/sounds/` (`chime.wav`, `stick.wav`, `tear.wav` and `tick.wav`). The MIT grant covers the project's playback code in `public/sound.mjs`, without granting rights to the sounds.
- The planner's identity, fonts, task data, sample records, saved state and generated reports remain outside the grant.

## GSAP

The lock identifies gsap 3.15.1 under the [GSAP Standard License](https://gsap.com/standard-license/). The project's own animation control code in `public/motion.mjs` is included above. GSAP itself remains under its upstream terms. At startup `server.mjs` copies `node_modules/gsap/dist/gsap.min.js` to ignored `public/gsap.min.js`. Neither copy is included in this MIT grant. Preserve the upstream notices and check the applicable GSAP terms before bundling or redistributing the library.
