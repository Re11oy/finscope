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

- Before merging, loop with Greptile: wait for its review, read every comment, fix or answer each one, resolve the threads, push, and repeat until it gives 5/5 with no open comments, at most 5 rounds. `greploop` from [greptileai/skills](https://github.com/greptileai/skills) does this loop.
