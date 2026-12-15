# CLAUDE.md - Game Shelf

Free, original 2D browser games made by a family, some designed by kids. Live at
https://reverie-revival.github.io/games/ (GitHub Pages serves `main`). The owner playtests everything and is
learning the code, so explain as you go.

This file is committed to a **public** repo: keep it free of personal details. Private notes (family, ages, how the
owner likes to work) live in Claude's memory and in `HANDOFF.md`, which is gitignored.

## Start of every session
1. Read `HANDOFF.md` (live state, what's waiting). In the first reply, say in one or two lines where things are.
2. `git status` and `git fetch`; flag anything unexpected, or HANDOFF claims that don't match what's on disk.
3. If the session's goal isn't clear, ask, then stay in that lane.

## How to talk
Plain language, answer first, define terms the first time. Post a one-line progress update between big steps.
End each task with: what changed, why it matters, what was checked, and one yes/no next step. Say plainly what
failed, was skipped or wasn't tested by hand. Recommend one option rather than listing many.

## How we build
- Follow [`docs/game-standards.md`](docs/game-standards.md) for every game: idea first, plain HTML/CSS/JS, numbered
  sections in `game.js`, settings and data tables at the top, touch controller, unique save keys.
- Original and kid-friendly always. No real people, chat, accounts or stored personal data.
- Record big choices in `docs/decisions/`, and park unbuilt ideas in `docs/ideas.md`.

## Testing (this is a light laptop)
`tools/check.sh` (syntax, game tests, privacy scan), scripted terminal test runs and a few hidden-browser
screenshots are fine. No long browser sessions
or local servers unless the owner asks. Open the game in the owner's own browser for the real playtest.

## Git
- Commit finished work to `main` locally with a clear message.
- **Pushing `main` publishes the live site:** push only when the owner says so. Run `tools/stamp-versions.sh` and `tools/check.sh` first (the stamp is what
  makes new files reach the iPads), and a code review for bigger changes), then check the live site. Never force-push. Never push the local branch `local-history-backup`.

## Security hard rules (no session waives these)
- No secret values in any file, command, log, commit or reply.
- No personal details in committed files (credit kid designers as "Designed by a kid").
- Ask by name before downloading or installing anything. Outside code needs a review and goes unchanged into
  `shared/vendor/<name>/` with its license.
- Outward actions (pushing, publishing, posting) need the owner's yes after they see what's changing.

## End of a session
When the owner wraps up: rewrite `HANDOFF.md` to current (replace, don't pile up), commit finished work, and ask
before pushing.
