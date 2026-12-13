# Status: Elemental

**Updated:** 2026-12-13 · **State:** Active
**One line:** A high-fantasy, physics-driven mobile action-adventure where you learn to move the elements.

This is the hand-off. Read it first; update it in the same PR as the work (see `CLAUDE.md`, Session protocol). History goes in [`LOG.md`](LOG.md).

## In flight

- Director pass (`docs/DESIGN_DECISIONS.md`): phases `decide` and `audit` done; top 10 agreed as ranked (2026-12-13).
- Phase `feel` (PR #6): CI fixed, debug readout hidden, sound (D-018), haptics (D-019), element shapes (D-020), feel tuning moved into `src/data/feel.js`, a card per verb in `docs/FEEL.md`. **Stopped for a device playtest** (`docs/playtests/PLAYTEST_02.md`).
- PR #5 carries the decide and audit docs to `main` (they merged into stacked branches); merge it before #6.
- Haptics: `@capacitor/haptics` is in `package.json` (Caleb's yes, 2026-12-13); run `npm install && npm run ios` on the Mac to feel it.

## Next up (ranked)

The audit's top 10 (`docs/AUDIT_2026-12.md` §6), until Caleb reorders it:

1. ~~Fix CI's browser step~~ (done, PR #6).
2. ~~Hide the debug readout~~ (done, PR #6).
3. `?bench` and play on the iPhone 15 (Caleb): `PLAYTEST_02.md`.
4. ~~Synthesised sound~~ (built; feel unverified).
5. Probe the critical path's objects (Saltmere's breach stones first).
6. ~~Haptics~~ (built, plugin added; feel unverified).
7. ~~A second cue for Earth vs Fire~~ (built; readability unverified).
8. Seed Act III in Act II; make the grey man's clues escalate.
9. Decide how Bram leaves.
10. Refresh CHECKLIST and README.

## Later / ideas

- `docs/GROWTH_AND_COMBAT.md` is a proposal, not a decision.
- Two flaky probes on CI: `creatures.js` §4 (the last hound) and `ruin.js` (catch and throw back). Both pass on a rerun; make them deterministic.

## Waiting on Caleb

- Switch the GitHub default branch to `main` once this PR merges (Settings > General > Default branch).
- Build the first town in the editor on the iPad and press Save for Claude.
- Play the current build with `docs/AUDIT_2026-12.md` open, run `?bench`, and agree or reorder its top 10 (`docs/playtests/PLAYTEST_01.md`).
- Decide D-017 (devlog is `docs/LOG.md`, not a new `DEVLOG.md`).

## Known issues

- CI's browser probes have failed on every run since 2026-10-10: the runner became Ubuntu 26.04, which Playwright 1.56 doesn't support. Static checks still pass. Fix: pin `runs-on: ubuntu-24.04` or upgrade Playwright (audit T1).

## Read more

- [`CHECKLIST.md`](CHECKLIST.md) (master checklist), [`ROADMAP.md`](ROADMAP.md), [`DESIGN_BRIEF.md`](DESIGN_BRIEF.md).
