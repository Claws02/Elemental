# Elemental: battle audit (2026-12-23)

Caleb asked, 2026-12-23: make the game "a fun battle and game", look at everything, and where something can't be done, prove why and prove the other paths. This audit is of the default branch at `041aea9` (PR #12 merged) against that goal. A second Claude session ("Element visuals upgrade") is building the Training Arena and player-against-player now, so this pass stays out of `src/training/`, networking, `engine/Post.js` and `engine/Kit.js`, and works on the story's fights.

Severity: **P0** breaks the game or hides everything else · **P1** a player feels it in every fight · **P2** polish or debt. Labels: **[verified]** a test, a measurement or a reading of the code shows it · **[unverified]** needs the phone · **[rec]** · **[assumption]**.

## 1. What this pass could not do, why, and the other path

| Roadblock | Proof | Other path |
|---|---|---|
| "Absolutely perfect" can't be shown | Perfect has no measure, and fun is felt by a thumb. This session has no phone, and the director's rule is never to claim a feel change works until Caleb has played it. | Measure what a feel rests on (can the tell be seen, how many strike at once, how long you have), fix those, and put the rest to a device playtest with yes/no questions (`playtests/PLAYTEST_03.md`), then fix what it finds. |
| No browser in this session | Installing headless Chromium was refused by the session's permission system on 2026-12-12, and it isn't retried. | CI runs every probe in a real Chromium on every push. This pass's new probe, `qa/battle.js`, runs there in the `core` group. |
| Another session is editing the same game | Its branch moved six times on 2026-12-22 and 23, through `src/training/`, the picture and the arena's creatures. A message to it needs Caleb's okay first, so none was sent. | Separate lanes (above), small PRs off the default branch, and the arena's probes in CI catch it if this pass breaks the arena. |
| Player against player | Caleb asked the other session for it at 03:38 UTC today. Two sessions building one network layer would collide. | Left to that session. Nothing here blocks it: the arena's moves already take any caster (`STATUS.md`). |

## 2. Gaps, ranked

| # | Sev | Area | Finding | Evidence | Who | Now |
|---|---|---|---|---|---|---|
| 1 | P0 | Device | Nothing in the story's fights has been played on the phone since December: Playtest 02 waits, and `?bench` has never been run on the new picture (D-028). | `STATUS.md` Next up 1; `playtests/PLAYTEST_02.md` unscored | Caleb | `PLAYTEST_03.md` folds it in |
| 2 | P0 | CI | The default branch is red: the `arena` (stories) and `arena-lessons` (training) groups fail on `041aea9` and `a8fedb3`; the other five groups pass. **[verified]** | GitHub check runs on both commits | Other session: its branch (`4f4f0b9`) fixed the probe's tap and logs "Falling Gale does no harm on CI … Open." | open |
| 3 | P1 | Readability | No animal ever showed its tell or a hit. The glow before a blow, and the white flash when struck, light `model.ownMaterials.body`, and only Wielders had one: all twelve animal models share the kit's body material. **[verified, reading]** | `Creatures.js` `_pose`; `CreatureModels.js` builds with the shared material | this pass | **fixed** (D-032) |
| 4 | P1 | Enemy AI | A Thornhound lunged from its 4.5 m ring at 9 m/s, about 0.5 s, with no sign but that invisible glow. Every creature timed its own blow, so three hounds, a boar and a flock could all land in the same instant. **[verified]** | `Creatures._pack`, `_fly`, `_charge`; `qa/battle.js` counts how many strike at once with the tokens off | this pass | **fixed**: hounds crouch and glow 0.5 s first; at most two strike at once (attack tokens) |
| 5 | P1 | Camera, readability | Nothing warned of a blow from behind. The camera frames only what you hold (`CameraRig` "frame the target"), and a phone player can't orbit and fight at once. **[verified, reading]** | `CameraRig.update` | this pass | **mark added** at the screen's edge toward a blow winding up (D-032). A camera that turns toward an attacker is next (§4) |
| 6 | P1 | Hit feel | A blow on a creature showed only that missing flash; a hitstop only above 24 damage; a kill had no effect at all. **[verified, reading]** | `Juice.js` listened to `CREATURE_HIT` for the hitstop only, and not to a death | this pass | **fixed**: the element flares where it stands; a kill rings, puffs and lights |
| 7 | P1 | Combat depth | Two fight systems. The arena's moves (matter, clashes, combinations, D-026 to D-030) aren't in any story fight; the story fights with the older verbs. D-027 decided one game. | `STATUS.md` Next up 0 | Other session | open |
| 8 | P1 | Rules | D-030 gives the arena a **breath** ring and a **rest** after each move. D-003 is decided: "no cooldowns", no "resource bar". D-030 doesn't name D-003, so the decided rule was changed without a record that says so. **[verified, reading]** | `DESIGN_DECISIONS.md` D-003, D-030; `data/training.js` `TEMPO` | Caleb | needs your word |
| 9 | P2 | Balance | Recovery outruns most fights. Health comes back at 22 a second after 3.5 s unhurt: one hound does 5.5 a second at most, so stepping back for eight seconds always heals you fully. Fights carry nothing from one wave to the next. **[verified, arithmetic]** | `Vitals.js` `VITALS.regen`, `regenAfter`; `data/creatures.js` | Caleb, by playing | `Vitals.js` says forgiving is on purpose (the brief: don't punish experimenting). Proposal: 10 a second after 5 s. Not changed: it's feel and the brief |
| 10 | P2 | Rules | Tuning outside `src/data/`: `VITALS` (`player/Vitals.js`), `JUICE` (`art/Juice.js`), `TRUCE` and `FLEE_GONE` (`Creatures.js`). | `CLAUDE.md` Rules | this pass | **fixed**: `data/combat.js` (VITALS, fleeGone, truce), `data/juice.js` (JUICE). WADE and SWIM stay in `WaterBodies.js` |
| 11 | P2 | Hit feel | An animal struck doesn't flinch: only a stone over 12 damage dazes it, and nothing moves its body but physics. | `Creature.react` | this pass | **fixed**: an animal struck over 4 damage is pushed back by weight and rocks back 0.18 s |
| 12 | P2 | Tests | `creatures.js` §4 (the last hound flees) failed once on 2026-12-13 and passed in its twin run; not yet made steady. | `LOG.md` 2026-12-13 | this pass | open |
| 13 | info | Realism | Bodies, throws and hits are real physics (cannon-es); walking 3.2 m/s and running 6.8 m/s are a person's speeds. Gravity is 22 m/s², over twice the Earth's, so jumps land quickly. That reads as a game, on purpose. | `data/feel.js` | — | no change |

The story itself was rewritten to the credits in PR #7 (five acts) after the 2026-12-12 audit. This pass didn't reread it beat by beat; that audit's story table (`AUDIT_2026-12.md` §3) should be redone against PR #7 before Act III's polish.

## 3. What this pass changed (D-032, `qa/battle.js`)

- Every animal has its own body material, so its tell glow and its hit flash show (no new draw calls).
- A Thornhound about to lunge glows for 0.5 s and crouches, head down.
- **Attack tokens:** at most two creatures commit to a blow at the hero at once (a lunge, a charge, a dive at you). The rest keep circling, ready, and ask again after 0.35 to 0.8 s. A bird diving at a roof doesn't count.
- A creature winding up off screen puts an orange chevron at the screen's edge, pointing at it, brighter as the blow nears.
- A hit flares the element's colour where the creature stands (at most every 0.15 s, so a stream doesn't strobe); a kill rings the ground, puffs dust and lights it.
- Struck over 4 damage, an animal is pushed back (less if it's heavy, an elite or steady) and rocks back for 0.18 s. Wielders don't: the arena's own states (D-030) answer for a person, and a push moved its bots out from under the next blow (CI caught it).
- The hero's health numbers (`VITALS`) and the screen effects' (`JUICE`) moved into `src/data/`, as the tuning rule says.
- Every number is in `src/data/combat.js`. `qa/battle.js` checks all of it, and prints how many struck at once with the tokens off, as the "before".

## 4. Next, in order **[rec]**

1. Play `PLAYTEST_03.md` (about 15 minutes). It decides whether two tokens is right and whether the mark helps.
2. Answer #8: does D-030's breath replace D-003's "no cooldowns" in the arena, or does breath go?
3. This pass: `creatures.js` §4 made steady.
4. This pass, after the playtest: a camera that eases toward an attacker winding up behind you, but only while your thumb isn't on the camera, and only if D-027's lock-on doesn't already cover it.
5. The other session: CI back to green (#2), then the arena's controls in one story fight (#7).
