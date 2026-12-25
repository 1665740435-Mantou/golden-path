# Licensing and attribution

**MIT applies only to the source files below.** Each has an SPDX header. The [MIT text](LICENSES/MIT.txt) uses the public account name `1665740435-Mantou` for the copyright notice.

- [`examples/handoff.mjs`](examples/handoff.mjs)
- [`scripts/check-build.mjs`](scripts/check-build.mjs)
- [`tests/entry.test.mjs`](tests/entry.test.mjs)

This is the complete list for this revision. Only original contributions that the holder is entitled to license are covered. Everything else retains its existing terms. No license is added for unlisted files, data, artwork, fonts, marks or dependencies. An import or build step does not extend the grant. Preserve existing copyright notices.

## Existing planner and art

Earlier code, including the modified server, CLI and planning rules, needs a separate ownership check. The new example calls that CLI. Its file license covers only the caller.

Hold `public/icons.mjs`, `public/mark.svg`, the landscape artwork, `preview/dashboard.png` and all four sounds under `public/sounds/` (chime, stick, tear and tick) outside this grant pending proof of origin and permission. A short sound or an icon path still needs provenance. No font files are bundled. Planner records and generated reports are user content.

## GSAP

The lock identifies gsap 3.15.1 with the [GSAP standard license](https://gsap.com/standard-license/). The server copies the installed distribution to ignored `public/gsap.min.js` at startup. Preserve all upstream notices. Review the applicable terms before redistributing it or embedding the planner elsewhere. No GSAP code is licensed by this notice.
