# Status: Elemental

**Updated:** 2026-12-22 · **State:** Active
**One line:** A high-fantasy, physics-driven mobile action-adventure where you learn to move the elements.

This is the hand-off. Read it first; update it in the same PR as the work (see `CLAUDE.md`, Session protocol). History goes in [`LOG.md`](LOG.md).

## In flight

- **PR #7**: the overhaul (look, controls, sound, HUD) and the whole story to the credits, with `main` merged in. The PR's base is still the old default branch, not `main`.
- Phase `feel` (PR #6, merged) is waiting on a device playtest: `docs/playtests/PLAYTEST_02.md`. Its numbers for coyote time, jump buffer, climb reach and yank changed in PR #7.

## Next up (ranked)

1. Play it on the iPhone 15, prologue to credits, and run `?bench`: nothing since December has been felt on a device.
2. Run Elemental-Editor's tests against this `scene/schema.js` before bumping its submodule.
3. Put `qa/playthrough.js` in CI (it passes; about 6 minutes).
4. Screenshots of Acts III to V, looked at for clipping and camera trouble.
5. Decide D-021 (one sound engine) after listening on the phone.
6. Decide how Bram leaves (audit top 10, item 9).

## Later / ideas

- `docs/GROWTH_AND_COMBAT.md` is a proposal, not a decision.

## Waiting on Caleb

- Switch the GitHub default branch to `main` once this PR merges (Settings > General > Default branch).
- Build the first town in the editor on the iPad and press Save for Claude.
- Play the current build with `docs/AUDIT_2026-12.md` open, run `?bench`, and agree or reorder its top 10 (`docs/playtests/PLAYTEST_01.md`).
- Decide D-017 (devlog is `docs/LOG.md`, not a new `DEVLOG.md`).

## Known issues

- The browser probes depend on machine speed: wait in game time (`__W`), never real seconds. One is still flaky on CI only: `qa/bestiary.js`, Cindermite "lured: 0" (it reports `why` when it fails).

## Read more

- [`CHECKLIST.md`](CHECKLIST.md) (master checklist), [`ROADMAP.md`](ROADMAP.md), [`DESIGN_BRIEF.md`](DESIGN_BRIEF.md).
