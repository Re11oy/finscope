# Rules

Words: the **app** runs on the Flipper, the **interface** is the web page.

- Interface: TypeScript, React, Tailwind. Frontend only, no server.
- The app follows the Flipper guides and builds with uFBT.
- Do not overcomplicate. Boring, simple code wins. Less code wins.
- Structure for reading and extending, not for show.
- No comments, except in extreme cases. The code speaks for itself.
- No disclaimers or instruction text in the UI.
- Math and formulas live in `web/src/core`, apart from the UI, described in `web/src/core/README.md` and checked against open-source references.
- Tests cover the math. No tests that click through the UI for the sake of it.
- Lint and format are strict from day one: `npm run check` in `web` must pass.
- A mistake or correction that repeats becomes a lint rule.
- Work locally. Do not deploy.

# Pull requests

- Before merging, wait until every review on the pull request has finished, Greptile included, and read all its comments. Fix or answer each one first.
