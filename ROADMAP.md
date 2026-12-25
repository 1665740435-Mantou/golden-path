# Version and roadmap

This work is unreleased. Use the commit ID when reporting a result. For a future release, use semantic versioning. Reserve major changes for incompatible behavior, minor changes for compatible features and patches for compatible fixes. Record migrations and verification steps before tagging.

## Current behavior

The stored state uses a schema version and a separate revision counter. The server health response also has an API version. These values have distinct meanings. Preserve old planner data and the CLI's JSON output when changing any of them.

## Next work

1. Add a read-only backup verifier and a restore rehearsal that checks revisions, follow-ups and daily totals.
2. Cover simultaneous CLI and browser edits across Beijing midnight, including stale review regeneration.
3. Record the origin of sounds and icons, and review GSAP redistribution terms before planning a packaged build.
