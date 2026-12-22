# Status: Elemental

**Updated:** 2026-12-22 · **State:** Active
**One line:** A high-fantasy, physics-driven mobile action-adventure where you learn to move the elements.

This is the hand-off. Read it first; update it in the same PR as the work (see `CLAUDE.md`, Session protocol). History goes in [`LOG.md`](LOG.md).

## In flight

- **Fight controls are on trial in the Training Arena** ([`TRAINING.md`](TRAINING.md), D-025): built and passing its probe, waiting to be played. The game's own controls are unchanged. The earlier paper design ([`ELEMENT_CONTROLS.md`](ELEMENT_CONTROLS.md), D-022 to D-024) waits on it. Water still can't hit flyers in the game itself.
- The overhaul and the whole story to the credits (PR #7) are merged into the default branch and live on Pages.
- Phase `feel` (PR #6, merged) is waiting on a device playtest: `docs/playtests/PLAYTEST_02.md`. Its numbers for coyote time, jump buffer, climb reach and yank changed in PR #7.

## Next up (ranked)

0. Play the Training Arena and answer its five questions; then what won goes into the game, Water first, with the Cistern flock beaten by touch in a probe.
1. Play it on the iPhone 15, prologue to credits, and run `?bench`: nothing since December has been felt on a device.
2. Run Elemental-Editor's tests against this `scene/schema.js` before bumping its submodule.
3. Put `qa/playthrough.js` in CI (it passes; about 6 minutes).
4. Screenshots of Acts III to V, looked at for clipping and camera trouble.
5. Decide D-021 (one sound engine) after listening on the phone.
6. Decide how Bram leaves (audit top 10, item 9).

## Later / ideas

- `docs/GROWTH_AND_COMBAT.md` is a proposal, not a decision.
- One element alone for player against player, then battle royale. The arena's moves already take any caster; networking isn't started.

## Waiting on Caleb

- Training Arena: Duel, five rounds with "Does moving change the move?" on Yes, five on No.
- Switch the GitHub default branch to `main` once this PR merges (Settings > General > Default branch).
- Build the first town in the editor on the iPad and press Save for Claude.
- Play the current build with `docs/AUDIT_2026-12.md` open, run `?bench`, and agree or reorder its top 10 (`docs/playtests/PLAYTEST_01.md`).
- Decide D-017 (devlog is `docs/LOG.md`, not a new `DEVLOG.md`).

## Known issues

- The browser probes depend on machine speed: wait in game time (`__W`), never real seconds.

## Read more

- [`CHECKLIST.md`](CHECKLIST.md) (master checklist), [`ROADMAP.md`](ROADMAP.md), [`DESIGN_BRIEF.md`](DESIGN_BRIEF.md).
