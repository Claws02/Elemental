# Work log: Elemental

Newest first. One entry per piece of work, written in the same PR as the work:
what was done, how it was checked, and what's left. Plans live in [`STATUS.md`](STATUS.md).

## 2026-12-12 · Adopt the CLAW repo standard

- **Did:** Added `docs/STATUS.md` (this repo's hand-off), `docs/LOG.md`, the session protocol in `CLAUDE.md` and the `.claude/hooks/docs-check.sh` Stop hook, which stops a session once if it changed files but not these two docs. Moved `swim-halcyra.png` and `swim-verdant.png` from the root to `docs/assets/` (the audit's own fix T5) and `AUDIT_2026-10.md` to `docs/archive/`. Created `main` from `claude/elemental-game-design-os46tu`; this PR targets it.
- **Verified:** The hook was run against a scratch repo: clean tree passes, a code change without docs is stopped with the message, the second stop is let through, work plus docs passes. Links in moved files were checked with grep. The two pictures weren't referenced anywhere.
- **Left:** Default branch switch on GitHub (Caleb).

## Before this log

Last code change: Nov 2, 2026 (aim assist, pause menu, controls workshop). Earlier history is in git log.
