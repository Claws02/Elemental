# ELEMENTAL — context for Claude

High-fantasy, physics-driven mobile action-adventure: move the four elements
by touch (no element selector; material + gesture decide), and the world
remembers what you break. Storyboards the Avatar/VR game. three.js **r186** +
cannon-es 0.20 as vendored ES modules, no build, Capacitor 8. Scenes are data
(`scenes/*.json`) made in Elemental-Editor (which pins this repo as a submodule).

## Run / verify

```
npm run serve                 # python3 -m http.server 8140 → ?scene=courtyard | village | verdant …
bash qa/parsecheck.sh src     # parse + dead _refs (CI step 1)
node scripts/validate-scenes.mjs   # every scenes/*.json against the schema
node scripts/story-graph.mjs       # the story: flags set before read, moves taught before asked (--table: every beat)
node qa/unit.mjs              # saves, ledger, scene conditions
node qa/smoke.js              # boot, move, grab, flick, break, budget (needs server on :8140)
node qa/playthrough.js        # New Game to the credits on one save (~10 min headless)
node qa/<area>.js             # steer, look, lesson, core, creatures, prologue, abilities, terrain, world, movement, buildings, stories, online …
?bench                        # fixed Thornwick run, frame-time card (docs/PERFORMANCE.md)
?debug  ?mute  ?nohaptics     # fps readout · no sound · no buzz
bash qa/all.sh [name]         # every probe CI runs, in CI's own groups, three at a time (~20 min; `JOBS=`)
```

CI runs all of the above except the playthrough and ?bench, once per PR update and once after a merge, the probes in 24
parallel groups (`.github/workflows/ci.yml`; `qa/unit.mjs` fails if a probe or a part of one is in none). Probes draw one
picture a second (`qa/thin.js`), so the game runs at 50 to 60 steps a second there, as on a phone; `THIN=0` draws all, at
about 10. Something that moves should pass at both. A gameplay change gets a probe in `qa/`; run a new or changed one a few times before pushing.

## Map

| Path | What |
|---|---|
| `src/Game.js` | `startGame()`: wires systems, fixed frame order, `stop()` (the editor's Play uses it) |
| `src/engine/lib.js` | **the only importer of vendor/**: re-exports THREE, CANNON |
| `src/engine/` | Physics (tiers, debris budget), Renderer (quality tier), Post (glow, grade), Kit (model accumulator) |
| `src/elements/` | Earth/Fire/Water/Air systems (FireSystem 650 lines) |
| `src/input/` | Gestures (zones, flick), Intent (what a touch means), AimAssist |
| `src/core/` | EventBus, SaveGame (slots, checkpoints, .bak), Ledger, Progression |
| `src/scene/` | schema, Catalog (every type's model), validate. **Shared with the editor** |
| `src/audio/`, `src/ui/` | synthesised sound and music (`Score.js`, notes in `data/music.js`); HUD, guide, title, epilogue and credits |
| `src/world/`, `src/creatures/`, `src/story/`, `src/art/` | structures/skins, creatures+behaviours, story runner, models |
| `src/training/` | the Training Arena; `Field.js` brings its moves into the story's fights (D-052); `Battle.js` the battle for eight (D-068), `MySet.js` your movesets (D-069) |
| `pad.html`, `src/pad/` | a phone as a controller for two players on one screen (D-065); no engine in it |
| `src/net/`, `server/` | the line to an online duel, and from a phone to the screen (`Peer.js`); its server, for Cloudflare or plain Node (`server/README.md`) |
| `scenes/` | every place, as JSON (`docs/SCENES.md`) |
| `roblox/` | the Roblox version: its own code (Luau), tests and docs. Shares ideas with the web game, no files. Start at `roblox/README.md` |

## Rules

- Systems talk through `EventBus` (`EV` names). No system imports another to tell it something happened.
- Consequences commit only at a checkpoint (`Session.checkpoint()`). Dying restores. That's the brief's rule.
- `scene/schema.js` changes are editor changes too: run Elemental-Editor's tests after bumping it.
- Tuning lives only in `src/data/*.js` (feel, elements, sound, cues …).
- File-private helpers `_`-prefixed. Hold 60 fps on iPhone 15 (`docs/PERFORMANCE.md` budgets).

## Docs — read only what the task needs

| Task | Read |
|---|---|
| How a verb should feel, its tuning keys | `docs/FEEL.md` (a card per verb); numbers in `src/data/feel.js`, `elements.js`, `sound.js`, `cues.js` |
| Story fights: tells, attack tokens, hit feedback | `docs/FEEL.md` (Fighting creatures), numbers in `src/data/combat.js`; D-032 |
| Controls / touch meaning | `docs/CONTEXT_CONTROLS.md` (+ `CONTROLS_WORKSHOP.md` for the 11-02 decisions) |
| New fight controls on trial, the Training Arena | `docs/TRAINING.md`; numbers in `src/data/training.js` |
| How each element is bent (proposed, on hold) | `docs/ELEMENT_CONTROLS.md` |
| Scenes, editor format | `docs/SCENES.md` |
| Story, progression, abilities | `docs/STORY.md`, `docs/PROGRESSION.md`, `docs/ABILITIES.md` |
| The iPhone app: building it, what is left before the App Store | `docs/IPHONE_APP.md`; saves `src/core/Keep.js`, crashes `src/core/Faults.js` |
| Architecture / where things go | `docs/TECH_ARCHITECTURE.md` |
| What's next | `docs/ROADMAP.md`, `docs/CHECKLIST.md` |
| Any design change (controls, feel, story, UX) | `docs/DESIGN_DECISIONS.md`: write the D-### entry first; *Decided* items change only through a new entry |
| The Roblox version | `roblox/README.md`, `roblox/docs/PLAN.md` (what next), `roblox/docs/LIMITS.md` (what can't move over) |
| Vision (rarely) | `docs/DESIGN_BRIEF.md` (36 KB, written for Unity) |

`archive/AUDIT_2026-10.md` is history; `AUDIT_2026-12.md` is the current audit, `AUDIT_BATTLE_2026-12.md` the fights', `AUDIT_STORY_2026-12.md` the story's; `MASTER_PLAN.md` is what comes next, ranked; and `playtests/` holds device playtest cards. `GROWTH_AND_COMBAT.md` is a proposal, not a decision.

## Shared kit

`Claws02/claw-kit` is this repo's stack generalized (Gestures, SaveSlots, EventBus came from here) plus shared tools. New games start from it. Elemental can adopt its tools (parsecheck.mjs is the Windows-safe port of `qa/parsecheck.sh`) without touching gameplay.

## Session protocol (CLAW repo standard v1)

- **Start:** read `docs/STATUS.md` before anything else. It's the hand-off: state, what's in flight, next up.
- **Finish:** in the same branch/PR as the work, add a dated entry at the top of `docs/LOG.md`
  (did / verified / left) and refresh `docs/STATUS.md` (In flight, Next up, Waiting on Caleb).
  `.claude/hooks/docs-check.sh` stops the session once if code changed and these didn't.
- Long-range plans stay in their own docs (`docs/ROADMAP.md` etc.); STATUS links to them, it doesn't copy them.
- Dated one-off reports (audits, reviews) go in `docs/archive/` once they're acted on.
