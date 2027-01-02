# Design decisions

The numbered log of ELEMENTAL's design decisions: what was asked, what was weighed, what was chosen and how to check it. Every non-trivial design change gets an entry **before** it's built. A *decided* entry changes only through a new entry that supersedes it, with the evidence that justifies the change, brought to Caleb as a proposal.

D-001 to D-016 were written retroactively on 2026-12-12 from the docs, the commits and the tests, so the reasoning stops living in chat history. Where the original reasoning wasn't written down, the entry says so instead of inventing it.

**Labels:** **[verified]** a test or measurement shows it · **[unverified]** needs the phone · **[rec]** recommendation · **[assumption]**. **[probe]** a browser probe covers it, but browser probes haven't run green in CI since 2026-10-10 (the runner moved to Ubuntu 26.04, which Playwright doesn't support) and couldn't run in the 2026-12-12 session, so it isn't re-verified (`AUDIT_2026-12.md` T1).

## Template

```
### D-### <short title>            Status: proposed | decided | superseded by D-###
Question:    the one question this answers
Player fantasy served:   what the player should feel they ARE in this moment
Loop level:  moment (0–3 s) | encounter (30 s–3 min) | place (10–40 min) | act | campaign
Options:     2–4 real alternatives, including "leave it as is"
Evidence:    tests, measurements, playtest notes, references (named, never invented)
Tradeoffs:   per option: clarity, feel, mastery ceiling, consequence, perf cost, content cost, test cost
Mobile fit:  thumb reach, finger occlusion, one- vs two-handed, interruption and resume
Decision:    the option, and the 1–2 variables that would flip it
Verify by:   the probe that proves it [verified] + the playtest item that judges it [unverified]
```

## The lenses every decision passes through

| Lens | Question it must answer | Fails when |
|---|---|---|
| **Fantasy** | Does this make the player feel like someone who moves the world with their hands, in a world that remembers? | It's a menu, a meter, a cooldown, or a button where a gesture could be |
| **Predictability** | Can a first-time player guess what will happen *before* acting? (material says element, gesture says verb) | The same touch means two things, or an outcome surprises in a way that feels random rather than earned |
| **Feedback** | Is there a visible response within 1–2 frames of touch, and is the outcome legibly *caused by the player*? | A delay with no wind-up shown, or something breaks and the player can't tell why |
| **Teaching** | Is it learned by doing first, named second (Cael says it after you've done it)? | A text box explains a thing before the player has tried it |
| **Mastery** | Is there a skill ceiling: timing, aim, combinations, restraint? | The optimal play is obvious and stays the same forever |
| **Consequence** | What does the ledger record, is it fair, and can it ever block the critical path? | The player is punished for a thing the game didn't show, or destroys their own way forward |
| **Ergonomics** | Does it work with thumbs on a 6.1-inch screen, with the hand hiding part of the view? | A key target is under the thumb, smaller than 44 pt, or needs a stretch to the far corner |
| **Accessibility** | Colour-blind safe (the element colours!), captions, hold-time and aim alternatives | Information carried by colour or sound alone |
| **Cost** | Frame-time cost against the `PERFORMANCE.md` budget; content and test cost | It's added without a `?bench` comparison |

## Index

| ID | Title | Status | Date |
|---|---|---|---|
| D-001 | The web stack, not Unity | decided | 2026-09-29, reaffirmed 2026-12 |
| D-002 | Context controls: the material and the gesture choose the element | decided | 2026-09-29 |
| D-003 | No element selector, no power buttons, no cooldowns | decided | 2026-09-29 |
| D-004 | Water: a stream while connected, a yank tears it into an orb | decided | 2026-09-29 |
| D-005 | Air comes from the hero, blows and carries nothing | decided | 2026-09-29 |
| D-006 | Fire gets away from you, on purpose | decided | 2026-09-29 |
| D-007 | Held things travel with you | decided | 2026-11-02 |
| D-008 | Aim assist: Off / Assist / Lock, Assist at 10°, thrown things only | decided | 2026-11-02 |
| D-009 | Consequences commit only at a checkpoint; dying restores | decided | 2026-09-30 |
| D-010 | The world speaks in people, never meters | decided | 2026-09-30, scoped 2026-10-30 |
| D-011 | Power from use, Control from restraint; techniques wait on Control; soft gates | decided | 2026-10-30 / 11-01 |
| D-012 | After the prologue: Fire wild, Earth Cael's to teach, Water and Air dormant | decided | 2026-10-30 |
| D-013 | Cael's charm: worn stills the wild; refused, the power surges | decided | 2026-09-30 |
| D-014 | Wielders yield and never die | decided | 2026-10-04 |
| D-015 | Roads close by someone you can see until the story gets there | decided | 2026-10-30 |
| D-016 | Who the Act III–V cast are: Isolde, Corvane, Thessaly | decided | before 2026-10-30 |
| D-017 | The devlog is `docs/LOG.md` | proposed | 2026-12-12 |
| D-018 | A synthesised sound language, one family per element | decided | 2026-12-13 |
| D-019 | Haptics: native plugin, vibrate where it exists, nothing on iOS Safari | decided | 2026-12-13 |
| D-020 | Each element reads by shape as well as colour | decided | 2026-12-13 |
| D-021 | One sound engine: `AudioSystem.js`, tuned as D-018 says | proposed | 2026-12-22 |
| D-022 | An attack is a drag from the element's source to the target; five gestures for every element | proposed | 2026-12-22 |
| D-023 | Water is drawn, then carried | proposed | 2026-12-22 |
| D-024 | The Aim setting covers streams, jets and wind too | proposed | 2026-12-22 |
| D-025 | New controls are tried in a separate Training Arena first | decided (the arena); the controls in it are on trial | 2026-12-22 |
| D-026 | In a fight, how you move picks the move; any hit with a new element combines | decided for the arena; in the game once D-027 is | 2026-12-22 |
| D-027 | One game: motions when locked on, hands on the world when not | decided; in the arena, not yet in the story | 2026-12-22 |
| D-028 | A finished picture: colour, glow and detail drawn by shaders, not by files | proposed (asked for 2026-12-22; the look awaits a phone) | 2026-12-22 |
| D-029 | Moves are matter: they come from somewhere, meet each other, and grow | proposed (built in the arena) | 2026-12-22 |
| D-030 | A move takes time, everything can be stopped, and elements take hold of bodies | proposed (built in the arena) | 2026-12-23 |
| D-031 | Duels online: a friend's code, best of three, one to four elements | proposed | 2026-12-23 |
| D-032 | Story creatures warn before they strike, take turns, and show a blow | proposed (built; unverified under a thumb) | 2026-12-23 |
| D-033 | In the arena: breath stays and punishes repetition; blows are announced; Fire and Water have their own way out of the ice | decided | 2026-12-23 |
| D-034 | In the arena: carried by your element (a ride for each), and doing things well opens deeper moves | decided | 2026-12-23 |
| D-035 | In the arena: you read the opponent, not a ring | decided | 2026-12-23 |
| D-036 | In the arena: the way your thumb goes is the way the element goes; swipe down; the thumb that stays down leads it; nine more combinations | decided | 2026-12-23 |
| D-037 | In the arena: only air lets you float; earth, fire and water fall at your own weight | decided | 2026-12-24 |
| D-038 | In the arena: how you swing is how the move is made: hard or quick, big or tight, and from which side | proposed (built, unplayed) | 2026-12-24 |
| D-057 | A reason to come back: coins for how you fight, six cups, fourteen rivals | decided (built, unplayed) | 2026-12-27 |
| D-058 | The Climb: one life, floor after floor, each a little harder | decided (built, unplayed) | 2026-12-27 |
| D-059 | Your record: what you have won, where you begin | decided (built, unplayed) | 2026-12-28 |
| D-060 | The iPhone app: the same game, in an app that keeps its saves | decided (built; simulator only) | 2026-12-28 |
| D-069 | Movesets: as many as you like, by name, in two touches, and in sight before every fight | decided (built, unplayed) | 2027-01-01 |
| D-068 | Battle: eight at once, nobody is out, and you score the number over their head | decided (built, unplayed) | 2027-01-01 |
| D-067 | The phone as a controller: two buttons, both ways up, and catching by resting | decided (built, unplayed) | 2026-12-31 |
| D-066 | The title has three things to press | decided (built, unplayed) | 2026-12-31 |
| D-065 | Phones as controllers: a page of their own, and a straight line to the screen | decided (built, unplayed) | 2026-12-31 |
| D-064 | Two players on one screen, each with their own half | decided (built, unplayed) | 2026-12-31 |
| D-063 | A tournament ends in the next match, not in a lesson | decided (built, unplayed) | 2026-12-31 |
| D-062 | Boosts: one of three before every fight, and coins open more of them | decided (built, unplayed) | 2026-12-31 |
| D-061 | Roblox gets the arena, written again, and not the story | proposed (built, unplayed) | 2026-12-27 |
| D-056 | The arena is a tournament: duels that lead to a final of four | decided (built, unplayed) | 2026-12-27 |
| D-055 | The title is you, with the four elements; and you see yourself while you make them | decided (built, unplayed) | 2026-12-27 |
| D-054 | Faces: eyes, lids, brows and a mouth on the models we have | decided (built, unplayed) | 2026-12-27 |
| D-053 | Music written as notes and played by instruments made in code | decided (built, never heard by a person) | 2026-12-27 |
| D-052 | The arena's moves in the story's fights; the game's own controls for the world | decided (built, unplayed) | 2026-12-27 |
| D-051 | A special move is held until it sparks: no button | decided (built, unplayed) | 2026-12-26 |
| D-050 | Lightning, ice, lava and crystal, on one sign; any two of the eight combine | decided (built, unplayed) | 2026-12-26 |
| D-049 | Your sets and your own fighter, in the arena and online | decided (built, unplayed) | 2026-12-25 |
| D-048 | Held upright, the arena is seen from further off; and nobody stays in the air | decided (built, unplayed) | 2026-12-25 |
| D-047 | A round lasts 30 seconds to a minute, and nobody is moved from one spot to another at once | decided (built, unplayed) | 2026-12-25 |
| D-046 | Eight tricks, stones for earth only, and power measured against a round of 15 to 35 seconds | proposed (built, unplayed) | 2026-12-25 |
| D-045 | In the arena: what isn't yours can be in your hand: their shot, the line of a wall, a standing stone | proposed (built, unplayed) | 2026-12-25 |
| D-044 | The arena at sunset, moves with volume and weight, and great moves that take a while | proposed (built, unplayed) | 2026-12-25 |
| D-043 | Great moves: one for each element, as big as the arena, led by the thumb | proposed (built, unplayed) | 2026-12-24 |
| D-042 | Your own moves: forty more, and what each stroke does is yours to choose | proposed (built, unplayed) | 2026-12-24 |
| D-041 | The arena's screens: the match in one place, and no sandbox | decided (built, unplayed) | 2026-12-24 |
| D-040 | The story: one load the stones share, one new fact in each place, every move taught where it's needed, every choice answered | proposed (built in the story PRs) | 2026-12-24 |

---

### D-001 The web stack, not Unity            Status: decided
Question:    What does ELEMENTAL run on?
Player fantasy served:   n/a (production decision); indirectly, "it runs on my phone, now".
Loop level:  campaign
Options:     (a) three.js + cannon-es + Capacitor, no build step · (b) Unity, as `DESIGN_BRIEF.md` assumes · (c) leave the choice open
Evidence:    `TECH_ARCHITECTURE.md` §1 (why not Unity: HBD ships on this stack, and every change can be built, run and screenshotted in CI and a cloud session; Unity can't be run or tested there). Caleb, Dec 2026: ELEMENTAL is the flagship and stays on three.js/claw-kit. 60 fps work recorded in `PERFORMANCE.md` (Thornwick physics step 2.6 → 0.4 ms, headless).
Tradeoffs:   (a) every change testable here; weaker at streaming, skinned characters, profiling; an 8–12 h 3D game in a web view is a stretch goal (stated in §1). (b) easier at scale; can't be built or tested by Claude; the code would be rewritten. (c) blocks everything.
Mobile fit:  Capacitor ships the same build to iOS and Android; iOS Safari's memory ceiling is the risk to watch.
Decision:    (a). Flips if: the iPhone `?bench` can't hold 60 fps through the heaviest built moment after the quality ladder, or Safari's memory ceiling stops a region loading.
Verify by:   `?bench` on the iPhone 15 **[unverified: never run on the device; CHECKLIST]**; CI green on every push **[static steps verified 2026-12-12; browser steps red since 2026-10-10, AUDIT T1]**.

### D-002 Context controls: the material and the gesture choose the element            Status: decided
Question:    How does the player choose which element acts?
Player fantasy served:   "I move the world with my hands": you reach for the thing, not a menu.
Loop level:  moment
Options:     (a) an element selector (wheel or four buttons) · (b) material + gesture decide, hold time per material · (c) gesture alone decides (each element its own gesture)
Evidence:    `CONTEXT_CONTROLS.md` (agreed 2026-09-29, commit f19e0c1). Caleb's own rule for hold times ("coals ignite really quickly … a rock should take about 1 second"). Phone test 2026-09-29: hold times feel right (CHECKLIST, Fire). `qa/smoke.js`: drag on timber doesn't ignite, hold does, a rock still grabs instantly.
Tradeoffs:   (a) clear, but it's a menu: fails the Fantasy lens, costs a thumb. (b) learnable and physical; edge cases need rules (accidental heating, see `CONTEXT_CONTROLS.md` Risks); mastery in knowing materials. (c) runs out of distinct gestures at four elements plus combinations.
Mobile fit:  one finger for one element; the hold ring shows the wind-up under or around the finger (occlusion is a known risk: the ring is drawn round the finger, not under it).
Decision:    (b). Tuning only in `src/data/materials.js`. Flips if: a playtest shows players repeatedly getting the wrong element on the same object (the Phase 3 wheel becomes an override, `CONTEXT_CONTROLS.md`).
Verify by:   `qa/smoke.js`, `qa/controls.js` **[probe]** + playtest: "did any touch do something you didn't mean?" **[unverified]**

### D-003 No element selector, no power buttons, no cooldowns            Status: decided
Question:    Do powers ever sit behind a button, a cooldown or a resource bar?
Player fantasy served:   the elements answer you; limits come from the world (the basin, the stone's weight), not a timer.
Loop level:  moment → encounter
Options:     (a) buttons and cooldowns, as action RPGs do · (b) none: limits are physical caps and Control · (c) leave as is
Evidence:    `ABILITIES.md` ("no buttons and no cooldowns"), `CONTEXT_CONTROLS.md`. Limits in the build are physical caps: three raised columns, four pulled stones, a basin's 8 m reach, wild Fire's burst after 3–5 s.
Tradeoffs:   (a) easy to balance, kills the fantasy and adds HUD. (b) balance comes from caps, Control and the ledger (lava is excess); harder to tune, but every limit is visible in the world.
Mobile fit:  no extra targets under the thumbs. **Scoped exceptions, already in the build:** the jump button (bottom-right, alongside the stick flick and Space), the pause gear, and the charm button. These are movement and meta, not powers.
Decision:    (b), with the exceptions above named. A new power behind a button needs a superseding entry. Flips if: a power can't be expressed as material + gesture without colliding with an existing touch.
Verify by:   reading `ui/Hud.js` for any power button (none today) **[verified 2026-12-12 by reading]** + playtest: "did you ever wish for a button?" **[unverified]**

### D-004 Water: a stream while connected, a yank tears it into an orb            Status: decided
Question:    How does water leave its source, and how does the stream end?
Player fantasy served:   holding a living current, then tearing a piece of it free.
Loop level:  moment
Options:     (a) break off at 8 m · (b) a fast yank (over 2200 px/s) or a flick tears it free; beyond reach it thins and falls short · (c) a hold to make an orb
Evidence:    `CONTEXT_CONTROLS.md` Water (agreed 2026-09-29; commits 17af1e0, fc34a57). Phone test: breaking off at 8 m meant far targets always needed an orb; the yank was Caleb's request. Hold-still is Fire's pull, so (c) would make one gesture mean two things. Orb gated at Water Control 3 (2026-11-01, ff8524c).
Tradeoffs:   (a) simple, but distance chose for you. (b) deliberate and physical; the threshold can misread a quick aim as a yank. (c) collides with D-002.
Mobile fit:  one-handed; a yank is a natural thumb motion.
Decision:    (b). Flips if: yanks don't register or aims tear free on the phone; then tune `YANK_PX` (today in `src/input/Intent.js`, which breaks the tuning-in-data rule: AUDIT P-item).
Verify by:   `qa/smoke.js` water checks, `qa/cistern.js` **[probe]** + playtest: "did the water ever tear free when you didn't mean it?" **[unverified]**

### D-005 Air comes from the hero, blows and carries nothing            Status: decided
Question:    Where does Air come from, and what may it do?
Player fantasy served:   your own breath, made strong.
Loop level:  moment
Options:     (a) Air from the world (like the others) · (b) from the hero: drag for wind, flick for a gust; it carries nothing; a gust hurts at most 12 · (c) Air carries light things
Evidence:    `CONTEXT_CONTROLS.md` Air (commits 9439340, 6146624). Phone test: three gusts felled the barricade (was 70 damage), and carrying planks stole Fire's touch so a broken plank couldn't be lit. Touch priority: a touch squarely on a thing beats the hero's touch area.
Tradeoffs:   (b) gives Air a clear source with no world object; makes the hero a touch target (min 60 px) that overlaps the move zone in portrait. (c) tried and removed.
Mobile fit:  the hero's touch area wins over the stick corner in portrait; a known collision to watch.
Decision:    (b). Flips if: players reach for the hero to move and get wind (measure misreads in `qa/controls.js`).
Verify by:   `qa/smoke.js` air checks **[probe]** + playtest **[unverified]**

### D-006 Fire gets away from you, on purpose            Status: decided
Question:    How fast does fire spread, and how much can the player take back?
Player fantasy served:   power you can't fully hold: the theme of the game in one element.
Loop level:  moment → encounter
Options:     (a) fast spread (3 s first neighbour, 12 s barricade) · (b) starts at a quarter strength, builds over 5 s, first neighbour at ~5 s, barricade in ~19 s · (c) slower still
Evidence:    CHECKLIST Fire (commit ebe398b): Caleb wanted more chance to stop it but still wanted it hard to control. Wild Fire rules in `PROGRESSION.md` (five, agreed). Water fights back over 0.8 s (d909df9).
Tradeoffs:   (b) keeps a window to undo a mistake, then punishes ignoring it; it's tense, and it's the ledger's main source of harm.
Mobile fit:  the hold ring warns before a fire starts; the risk is accidental heating while deciding where to throw (`CONTEXT_CONTROLS.md` Risk 1).
Decision:    (b), tuned in `src/data/elements.js` (`FIRE.startIntensity`, `FIRE.buildUp`). Flips if: playtests say fires feel unfair (started by accident with no warning seen).
Verify by:   `qa/smoke.js` 15 fire checks **[probe]** + playtest **[unverified]**

### D-007 Held things travel with you            Status: decided
Question:    When you walk while holding something, what happens to it?
Player fantasy served:   it's yours: it comes with you.
Loop level:  moment
Options:     (a) held at a world point, dragged at the edge of reach (the old build) · (b) held relative to the hero in the camera's frame; walk at 85% (heavy down to 50%) · (c) held at a fixed distance in the view (Half-Life 2)
Evidence:    `CONTROLS_WORKSHOP.md` §1–4 (2026-11-02): "the rock doesn't come with you", "you crawl while holding"; references named there (Half-Life 2, Control, The Force Unleashed). Commit bf867b4. `qa/controls.js` check 1.
Tradeoffs:   (b) reads naturally and keeps drag-to-place; costs a little speed by weight.
Mobile fit:  the thumb on the stick walks, the other finger keeps the hold: two-handed by design.
Decision:    (b). Flips if: carrying makes a puzzle trivial (carry a stone across a gate meant to need lifting).
Verify by:   `qa/controls.js` 1 **[probe]** + playtest: "did the stone go where you expected while walking?" **[unverified]**

### D-008 Aim assist: Off / Assist / Lock, Assist at 10°, thrown things only            Status: decided
Question:    How much does the game help a throw land?
Player fantasy served:   your aim, finished well: never the game playing itself.
Loop level:  moment → encounter
Options:     (a) none · (b) Off / Assist / Lock, Assist default bending within 10° (was 15°) · (c) always-on lock · (d) tap-to-throw · (e) a preview arc
Evidence:    `CONTROLS_WORKSHOP.md` §2 (Halo magnetism, Brawl Stars, The Force Unleashed's wrong-target lock), §4 decisions 2–5; commits bf867b4, 622ce23. `qa/controls.js` 2–3: the same flick 8° off a hound misses on Off, hits on Assist; 30° off, Assist leaves it, Lock finds it.
Tradeoffs:   (b) a setting for every player; the player's flick always picks the direction. (c) picks wrong. (d) rejected: a flick is the throw. (e) rejected by Caleb.
Mobile fit:  aim on a 6-inch screen is imprecise in depth; assist compensates without a target button. Setting in the pause menu, saved on the device.
Decision:    (b); streams and wind aimed by hand; new players start on Assist. Flips if: playtests show Assist hits feel unearned, or misses still feel unfair at 10°.
Verify by:   `qa/controls.js` 2–3 **[probe]** + playtest **[unverified]**

### D-009 Consequences commit only at a checkpoint; dying restores            Status: decided
Question:    When does the world write down what you did?
Player fantasy served:   a world that remembers, fairly: what you chose stays, what you died in doesn't.
Loop level:  encounter → campaign
Options:     (a) commit everything immediately · (b) work in a session, commit at `Session.checkpoint()`, restore on death · (c) commit only at scene exits
Evidence:    `core/SaveGame.js` ("write `session.work`; `checkpoint()` commits it; `restore()` goes back"); `CLAUDE.md` Rules ("That's the brief's rule"); commit a97850f. `qa/core.js`, `qa/resume.js` (dying comes back to the same checkpoint).
Tradeoffs:   (a) a death can lock in a disaster you didn't choose. (b) fair; but a long gap between checkpoints loses work. (c) too coarse.
Mobile fit:  phone sessions are interrupted: Continue resumes at the last checkpoint; the pause menu's "Save here and now" checkpoints on demand.
Decision:    (b). Flips if: backgrounding the app loses meaningful progress between checkpoints (Phase `play` checks interruption).
Verify by:   `qa/core.js`, `qa/resume.js`, `qa/unit.mjs` **[unit verified 2026-12-12: 30 ok; browser probes: probe]** + a phone kill-and-resume **[unverified]**

### D-010 The world speaks in people, never meters            Status: decided
Question:    How does the player learn what their choices cost?
Player fantasy served:   a world that remembers, in faces and voices.
Loop level:  place → campaign
Options:     (a) a morality or reputation meter · (b) the ledger is hidden; people say it (`story/Talk.js` order) · (c) both
Evidence:    `DESIGN_BRIEF.md` (no Good/Evil meter; "Maybe both are true"); `STORY.md` "How people answer you"; `core/Ledger.js` (five tallies per kingdom, five standings).
Tradeoffs:   (b) richer and harder to game; costs authored lines, and a player can miss what the world thinks.
Mobile fit:  no extra HUD.
Decision:    (b), **scoped**: "no meters" applies to consequences and standing. **Two HUD meters are decided exceptions:** the health bar (prologue third pass, 2026-09-30; it replaced "no bar, the screen's edges redden") and the element rings (2026-10-30, `GROWTH_AND_COMBAT.md` §4: "never a meter stays for consequences; powers get rings"). Flips if: playtests show players can't tell how a town feels about them.
Verify by:   `qa/talk.js` **[probe]** + playtest: "after Thornwick, how did the town feel about you, and how did you know?" **[unverified]**

### D-011 Power from use, Control from restraint; techniques wait on Control; soft gates            Status: decided
Question:    How does the player grow, and what stops them racing ahead?
Player fantasy served:   becoming more powerful than Cael, never automatically wiser.
Loop level:  act → campaign
Options:     (a) one level per element · (b) Power (use, destruction, fighting) and Control (training, restraint) separately; techniques at Control levels; Cael's soft gates (you can go on unready, and it's harder) · (c) hard gates
Evidence:    `PROGRESSION.md`, `GROWTH_AND_COMBAT.md` §4 (decided 2026-10-30), commits bb2ae7f, ba1a668, ff8524c. Includes "learn before you fight" (`CONTROLS_WORKSHOP.md` §4.4: Thornhounds moved after the yard). `qa/growth.js`, `qa/yard.js`, `qa/cistern.js`.
Tradeoffs:   (b) the theme in the numbers; drills cost play time (intended: the game "moved too fast"). (c) safer pacing, takes the choice away.
Mobile fit:  drills are short repeatable loops, good for phone sessions.
Decision:    (b). Flips if: playtests show the soft gate is ignored without consequence the player notices.
Verify by:   `qa/growth.js`, `qa/yard.js`, `qa/cistern.js` **[probe]** + playtest **[unverified]**

### D-012 After the prologue: Fire wild, Earth Cael's to teach, Water and Air dormant            Status: decided
Question:    Which elements does the player have after the stone cracks?
Player fantasy served:   one wild, frightening gift, and the others as awakenings to come.
Loop level:  campaign
Options:     (a) all four wild · (b) Fire wild, Earth taught first, Water and Air dormant until Lessons II and IV · (c) all four dormant
Evidence:    AUDIT_2026-10 S2 found three contradictory versions; settled 2026-10-30 (commit 9cc929c). `scripts/scenes/veyra.mjs:178` carries the canon in a comment. Lesson II wakes Water at the Cistern; Air at Skyreach (Lesson IV, not built).
Tradeoffs:   (b) makes Lessons II and IV awakenings, not trainings; keeps the prologue's all-four moment.
Mobile fit:  fewer live gestures early means fewer misreads for a new player.
Decision:    (b). This is the canon every doc and script must match; the story graph (Phase `story`) will check it in CI.
Verify by:   `qa/prologue.js` **[probe]**; a CI story-graph check **[not built yet]**

### D-013 Cael's charm: worn stills the wild; refused, the power surges            Status: decided
Question:    What does the player choose about their wild power?
Player fantasy served:   a person choosing between safety and freedom, and living with it.
Loop level:  act
Options:     (a) no choice · (b) the charm: worn stills every wild element (trained ones still answer); refused, surges every 40–90 s, counted as yours; can be put on later, then stays on
Evidence:    `PROGRESSION.md` (charm, surges; commit bed49b3); `SURGE` in `data/growth.js`; `qa/prologue.js`.
Tradeoffs:   (b) a real choice with systemic weight; surges can feel random (Predictability lens): they speed up under stress, which is readable only if the player sees why.
Mobile fit:  the charm is a small HUD button (a scoped exception in D-003).
Decision:    (b). Flips if: playtests read surges as the game being unfair rather than the power being wild.
Verify by:   `qa/prologue.js` **[probe]** + playtest **[unverified]**

### D-014 Wielders yield and never die            Status: decided
Question:    What happens when the player beats a human Wielder?
Player fantasy served:   strong enough to win without becoming a killer; the choice after is yours.
Loop level:  encounter
Options:     (a) they die like creatures · (b) hurt to 30% they kneel and yield (spared in the ledger); then let them go, send them to the ruler, or question them
Evidence:    `data/creatures.js` (`yieldAt: 0.3`, "Never killed"), `creatures/Behaviours.js` `_yield`; `STORY.md` Watchstone; commit 7fe327f; `qa/ruin.js` 4.
Tradeoffs:   (b) keeps Cael's death (by the player's hand, Act IV) the one killing that matters; costs fewer "kill" outcomes against people.
Mobile fit:  n/a
Decision:    (b). Flips if: a later act needs a human death that the player chooses (would need a superseding entry).
Verify by:   `qa/ruin.js` **[probe]**

### D-015 Roads close by someone you can see until the story gets there            Status: decided
Question:    Can the player walk ahead of the story?
Player fantasy served:   a real world with reasons, not invisible walls.
Loop level:  act
Options:     (a) open world from Act I (AUDIT_2026-10 S1) · (b) each closed road has a visible keeper who says why; the way back is always open; the compass only routes along open roads · (c) invisible walls
Evidence:    AUDIT_2026-10 S1 and §2.1; `ROADS` in `src/data/world.js`; commit 9118c50; `qa/world.js`.
Tradeoffs:   (b) authored reasons per road; a closed road must never strand the player (story graph will check).
Mobile fit:  n/a
Decision:    (b). Flips if: playtests show the keepers feel like walls with faces (then fewer gates, more reasons).
Verify by:   `qa/world.js` **[probe]**; story-graph check for stranding **[not built yet]**

### D-016 Who the Act III–V cast are: Isolde, Corvane, Thessaly            Status: decided
Question:    Who betrays, who misleads, who is behind it?
Player fantasy served:   a mystery you could have solved; one friend who chose you.
Loop level:  campaign
Options:     (from `STORY.md`) Isolde as betrayer or friend; Corvane as Architect or red herring; the Architect as a stranger or someone Cael knows
Evidence:    `STORY.md` The people (marked **Decided** for all three; the date wasn't recorded, it predates the 2026-10-30 audit, which refers to Thessaly). Seeds built: the grey man (Doran, Varn, Nerys), chisel marks at the Watchstone and Tidestone.
Tradeoffs:   Thessaly as Cael's teacher ties the Architect to Cael's death personally; Corvane as red herring must be **seen before Act III** (AUDIT_2026-10 S6, still open).
Mobile fit:  n/a
Decision:    Isolde a true friend; Corvane a red herring who may stand with you; Thessaly the Architect. Flips if: the story graph shows a reveal with no setup beat.
Verify by:   the story graph (setup → payoff) **[not built yet]**

### D-017 The devlog is `docs/LOG.md`            Status: proposed (acted on, easy to undo)
Question:    Where does each session's record go?
Player fantasy served:   n/a (process)
Loop level:  n/a
Options:     (a) a new `docs/DEVLOG.md`, as the director instructions say · (b) `docs/LOG.md` from the CLAW repo standard (PR #2), newest first, with `docs/STATUS.md` as the hand-off
Evidence:    PR #2 (open) adds `LOG.md`, `STATUS.md` and a hook that stops a session that didn't update them. The director instructions' own rule 5: extend, don't duplicate.
Tradeoffs:   (a) two logs that drift apart. (b) one log; the director's fields (date, phase, done, tests, next, open questions) fit its did/verified/left shape.
Mobile fit:  n/a
Decision:    (b): each director session writes its entry in `docs/LOG.md` with the phase named, and refreshes `STATUS.md`. Flips if: Caleb wants the director's log kept apart.
Verify by:   the docs-check hook passes at the end of each session.

### D-018 A synthesised sound language, one family per element            Status: decided (top-10 item 4, agreed 2026-12-13); feel unverified
Question:    What should ELEMENTAL sound like, and how is it made on a phone with no audio files?
Player fantasy served:   the world answers your hands: a boulder lands heavier than a pebble, fire breathes, water pours, air rushes
Loop level:  moment (every verb) and place (a bed per kingdom)
Options:     (a) leave it silent · (b) recorded samples (files, licences, load time, memory) · (c) synthesise in Web Audio from noise and oscillators, tuned as data · (d) (c) now, samples later for the few sounds synthesis can't make
Evidence:    `AUDIT_2026-12.md` C2: no `AudioContext` anywhere. The director's §3.3 ranks sound first. Web Audio mixes on its own thread, so the main-thread cost is a few parameter writes per frame [assumption until `?bench` on the phone].
Tradeoffs:   (a) cheapest, reads as a prototype. (b) richest, but every file is load time and iOS memory, and needs a licence trail. (c) no files, no licence risk, every number in `data/sound.js`; synthetic timbres can sound thin. (d) keeps (c)'s pipeline and leaves room.
Mobile fit:  iOS starts audio only inside a touch: the first pointerdown, touchend or key unlocks it. Backgrounding suspends it, returning resumes it. The silent switch mutes it, as players expect [assumption: Web Audio follows the switch on iOS; check on the phone].
Decision:    (d), building (c) now: `art/Sound.js` answers events like `art/Juice.js` does; one-shots panned by where they happen and faded by distance; loops for fire, stream, wind, glide and the hold ring; a bed per kingdom; dialogue ducks loops and bed; a chime is the music hook. Sound never carries information alone (the accessibility lens): every sound has a visual twin already. Flips if: the phone shows a frame cost, or Caleb finds a family wrong (then retune in data, or swap that family for a sample).
Verify by:   `qa/unit.mjs` (heavier lands lower, loudness by mass and speed, falloff) and `qa/juice.js` §6 (unlock on a key, each event plays once, far ones aren't heard, loops exist, dialogue ducks) [verified when CI runs] · `PLAYTEST_02.md` sound lines [unverified].

### D-019 Haptics: native plugin, vibrate where it exists, nothing on iOS Safari            Status: decided (top-10 item 6, agreed 2026-12-13); feel unverified
Question:    How does the hand feel a grab, a catch or an impact?
Player fantasy served:   the stone has weight in your hand
Loop level:  moment
Options:     (a) none · (b) `navigator.vibrate` only · (c) Capacitor Haptics on the native app, `vibrate` in browsers that have it
Evidence:    Capacitor's Haptics plugin: `impact({ style: 'LIGHT'|'MEDIUM'|'HEAVY' })` and `notification({ type: 'SUCCESS'|'WARNING'|'ERROR' })`, mapped to UIKit's impact and notification generators on iOS (capacitorjs.com/docs/apis/haptics, read 2026-12-13; the page is v9's, the API unchanged since 1.0). iOS Safari has no `navigator.vibrate` [assumption, consistent with the audit's note].
Tradeoffs:   (b) does nothing on the target phone. (c) works on the iPhone app; needs `@capacitor/haptics` (added to `package.json` 2026-12-13 at Caleb's yes; `npm install && npx cap sync` on the Mac).
Mobile fit:  light ticks for grab, throw and a hold ring starting; medium when a ring fills or a hard landing; heavy for impacts, catches and raised earth within 16 m; patterns for a lesson learned and something too heavy. Two buzzes closer than 50 ms become one. `?nohaptics` turns it off.
Decision:    (c), through `window.Capacitor.Plugins.Haptics`, so the web build needs no import and silently skips it. Flips if: the phone feels it as noise rather than weight (fewer events), or Caleb doesn't want the dependency.
Verify by:   `qa/juice.js` §7 (near events counted, far ones not) [verified when CI runs] · feeling it on the native build [unverified; `npm install && npm run ios` on the Mac].

### D-020 Each element reads by shape as well as colour            Status: decided (top-10 item 7, agreed 2026-12-13); readability unverified
Question:    How does a player who can't split amber from orange tell an Earth hold from a Fire hold?
Player fantasy served:   I always know what my hands are doing
Loop level:  moment (every hold) · accessibility lens
Options:     (a) recolour Fire further toward red/magenta · (b) a text label at the ring · (c) a shape per element: the ring cut in its own pattern and a glyph in its hole and in the badge · (d) (a) and (c)
Evidence:    `AUDIT_2026-12.md` C-list and top-10 item 7. Earth's rune #ffb347 and Fire's #ff5a2a are 0.186 apart in OKLab for normal vision and 0.132 for a full deuteranope, their hue difference gone and only lightness left [verified, `qa/unit.mjs`, Machado 2009 matrix]. The ring is 84 px and under a thumb, so its colour is the smallest, most covered thing on screen.
Tradeoffs:   (a) breaks the established palette and still leaves colour as the only channel. (b) words under a thumb are unreadable. (c) costs nothing per frame (the cut and glyph change only when the element changes) and also helps in sun glare; four glyphs to learn. (d) more change than needed until a player says (c) isn't enough.
Mobile fit:  CSS mask with `mask-composite: intersect` (and WebKit's `source-in`), which iOS Safari supports [assumption: check on the phone that the ring shows its cut, not a full band].
Decision:    (c). Earth: six heavy blocks and a stacked-block glyph. Fire: twenty thin teeth and a flame tip. Water: an unbroken band and a drop. Air: ten far-apart dashes and three gust lines. Tuning in `src/data/cues.js`. Flips if: the phone shows the glyph too small to read under a thumb (move it outside the ring), or players still mix them (then (d)).
Verify by:   `qa/unit.mjs` (every pair differs in glyph, cut and lit share) and `qa/elementfx.js` §6 (the ring and badge change shape with the element) [verified when CI runs] · `PLAYTEST_02.md` readability line, ideally with the phone's colour filter on [unverified].

### D-021 One sound engine            Status: proposed (built in the merge of `main` into the overhaul branch, 2026-12-22); feel unverified
Question:    Two branches each built a full synthesised sound engine. Which one plays?
Player fantasy served:   the same as D-018: the world answers your hands
Loop level:  moment and place
Options:     (a) `art/Sound.js` (D-018) · (b) `audio/AudioSystem.js` (the overhaul) · (c) both · (d) (b), carrying what D-018 decided
Evidence:    (c) plays every event twice. Only (b) covers the title, the volume setting, a bed per mood, voices, story cues and the newer moves and combos. Only (a) had impacts pitched by mass, the distance falloff, the hold ring's rising tone, ducking under dialogue and `?mute`.
Tradeoffs:   (d) keeps D-018's rules and its numbers in `data/sound.js`, but its exact timbres and its per-region beds give way to the overhaul's.
Mobile fit:  one audio context, one set of loops. Unlock on touch and suspend in the background work as in D-018.
Decision:    (d). `art/Sound.js` is gone (it is in git at 00eec2d). Haptics (D-019) and element shapes (D-020) are kept whole; the hold ring shows the element's cut and glyph, and above it what the hold will do. Flips if: the older timbres are preferred on the phone (then bring them over, voice by voice).
Verify by:   `qa/unit.mjs` (mass, loudness, falloff), `qa/juice.js` §6 and `qa/ui.js` (each event heard once, far ones not, dialogue ducks, the level at the output) · listening on the phone [unverified].

### D-022 An attack is a drag from its source to the target            Status: proposed (direction agreed 2026-12-22; details in `ELEMENT_CONTROLS.md` §2, §5, §9)
Question:    When you go for an enemy, which element acts, and how?
Player fantasy served:   you take hold of the element and send it
Loop level:  moment → encounter
Options:     (a) as it is: touching a creature is Fire's jet · (b) touch the enemy, and the element in hand acts · (c) drag from the source to the enemy · (d) the enemy's weakness picks
Evidence:    the phone: "the birds are impossible to beat with water". The Cistern flock with a script's finger held on the nearest bird: water within reach of it in 3 of 438 samples, under 1 of 80 HP.
Tradeoffs:   (c) never ambiguous, and the same for all four; slower than (a) or (b), and every attack starts near the hero. (d) takes the choice away.
Mobile fit:  the hero is 77 px tall in landscape and a flyer about 30 px wide at the top edge. What you carry waits where your thumb left it, 90 to 190 px from the hero. Combinations by one finger, because the other thumb is on the stick.
Decision:    (c). Flips to (b) if starting at the hero is too far a reach on the phone.
Verify by:   fights won by touch alone in the probes · a playtest [unverified]

### D-023 Water is drawn, then carried            Status: proposed (direction agreed 2026-12-22; details in `ELEMENT_CONTROLS.md` §4)
Question:    Where does your water come from in a fight?
Player fantasy served:   the river comes with you
Loop level:  encounter
Options:     (a) tied to the pool, 8 m (D-004) · (b) drawn, then carried, a few portions · (c) from the air, anywhere
Evidence:    in the Cistern flock the nearest bird was typically 11.8 m from the pool the stream rose from.
Tradeoffs:   (b) makes refilling part of the fight and keeps pools worth standing by. (c) makes them pointless. (a) means no water fight away from a pool.
Mobile fit:  the water carried is a thing you can touch; how much is left shows in its size, not a meter (D-010).
Decision:    (b), replacing D-004's yank with a flick. Flips if: running dry feels like waiting (more portions), or nobody ever refills (fewer).
Verify by:   `qa/water.js` (to be written) · a playtest [unverified]

### D-024 The Aim setting covers streams, jets and wind            Status: proposed (direction agreed 2026-12-22; details in `ELEMENT_CONTROLS.md` §3)
Question:    Who keeps a poured element on a moving target?
Player fantasy served:   your aim, finished well (as D-008)
Loop level:  moment
Options:     (a) by hand always (D-008) · (b) always locked while held · (c) the Aim setting decides: Off, Assist or Lock
Evidence:    as D-022. D-008 left streams and wind to the hand; the jet already follows its target, and is the one poured element that works on a flyer.
Tradeoffs:   (c) one setting to understand, three behaviours to tune.
Mobile fit:  a thumb covers a 30 px bird. Assist catches within 70 px and lets go at 110 px.
Decision:    (c). Changes D-008's "thrown things only"; its rules for throws stand. Flips if: Assist on a stream feels like the game playing itself.
Verify by:   `qa/controls.js`, a stream near a bird under each setting (to be written) · a playtest [unverified]

### D-025 New controls are tried in a separate Training Arena first            Status: decided 2026-12-22 (the arena); the controls in it are on trial, unverified under a thumb
Question:    How is a fight controlled with two thumbs and no element menu, and with more than two moves an element?
Player fantasy served:   bending is a motion, not a button
Loop level:  moment → encounter
Options:     (a) build D-022 (drag from the source to the enemy) into the game · (b) lock on, then the motion picks the element and how you move picks the move · (c) as (b), but moving never changes the move: the same motion again gives the next of a string
Evidence:    the playtester plays with two thumbs, so combinations by a second finger are out; two moves an element is too thin; and moving to pick the move may clash with dodging and firing back. The last is a fear, not yet a finding.
Tradeoffs:   (b) sixteen moves within one motion of each other, but the left thumb has two jobs. (c) the left thumb only moves, but the second and third move take repeating.
Mobile fit:  a touch on an enemy or the crosshair locks; after that the right thumb works anywhere. Strafing never changes the move in either.
Decision:    neither yet. (b) and (c) are a switch in the arena, with results kept for each; also one element alone, for training and fights between players, not the story. The game keeps its controls. D-022 to D-024 wait on this trial.
Verify by:   `qa/training.js` · the five questions in `TRAINING.md`, answered on the phone [unverified]

### D-026 In a fight, how you move picks the move; any hit with a new element combines            Status: decided 2026-12-22 after a phone playtest (the arena); the new combination rule unverified under a thumb
Question:    D-025's open one, and why combinations didn't come in the playtest.
Player fantasy served:   bending is a motion
Loop level:  moment
Options:     combine by (a) both elements landing on one target · (b) the element of your last move, landed or not, with the next hit
Evidence:    playtest: moving changing the move felt right; no combination was managed. Replayed 32 times: 16 of 16 standing or strafing, but its name was written over at once; 2 of 8 moving in; 0 of 8 moving back, where both moves are guards.
Tradeoffs:   (b) comes far more often, so a stun can't repeat on the same target within 4.5 s.
Mobile fit:  one thumb, one motion after another. The list says what each would make now.
Decision:    moving picks the move; (b). The motions need teaching: the Lessons.
Verify by:   `qa/training.js` 7 and 12 · a playtest [unverified]

### D-027 One game: motions when locked on, hands on the world when not            Status: decided 2026-12-22 after a second playtest (in the arena; not yet in the story)
Question:    Motions work for fighting and not for puzzles. One game, or two?
Player fantasy served:   actually controlling the elements
Loop level:  encounter → session
Options:     (a) one game, two ways of touching, the lock switching between them · (b) one app, the story and a separate Arena mode · (c) two games · (d) motions everywhere
Evidence:    the playtest: motions suit a fight, and would lose the feel of holding an element in a puzzle. The game's own touch (hold, drag, pour) is already that, and already runs in the arena while nobody is locked on.
Tradeoffs:   (a) two things to learn, though only the lock divides them. (c) two of everything to build, and neither has both halves.
Mobile fit:  the lock is already the one visible switch: crosshair lit, camera on the enemy.
Decision:    (a) for the story, with (b)'s Arena beside it for one element and players against each other. An enemy is locked only by touching it. Targeting can be turned off (hold the crosshair; a tap is the next enemy, D-029) by whoever would fight with the regular controls. Flips to (c) if a story fight with the lock feels like leaving the game.
Verify by:   one story fight with the arena's controls, then a puzzle straight after it, on the phone [unverified]

### D-028 A finished picture: colour, glow and detail drawn by shaders, not by files            Status: proposed (the upgrade asked for 2026-12-22; this look awaits a phone)
Question:    How do all the visuals step up without an art team, a build step or the frame rate?
Player fantasy served:   a world worth looking at, and elements that light it
Loop level:  moment and place
Options:     (a) model and texture files · (b) physically based materials everywhere · (c) keep the flat-colour models and add what the eye misses: a colour grade and glow over the whole frame, and surface detail worked out in the shader
Evidence:    screenshots of nine places before and after. What read as unfinished was the empty sky, the flat ground, ball-shaped trees and fire that lit nothing, not the models.
Tradeoffs:   (a) brings downloads, licences and a second style; (b) costs several times as much per pixel (PERFORMANCE.md). (c) adds up to nine small passes and some texture reads on the ground.
Mobile fit:  no new files. The finishing passes drop at the quality ladder's last rung and never run on 'battery'.
Decision:    (c). Bright skies with mountains; paving, grass, sand, snow and layered rock drawn on the ground; leafy crowns, jagged pines, ridged bark; glow and grade (`engine/Post.js`, `data/look.js`). Flips if: a phone can't hold 60 with it (then the finishing passes go first), or the colours feel too strong.
Verify by:   `qa/look.js` · `?bench` and eyes on the phone [unverified].

### D-029 Moves are matter: they come from somewhere, meet each other, and grow            Status: proposed (asked for 2026-12-22; built in the arena, unverified under a thumb)
Question:    How do moves feel like the elements rather than effects, and answer each other?
Player fantasy served:   the elements are real, and what they throw I can turn
Loop level:  moment → encounter
Options:     moves: (a) better-looking effects · (b) things in the world, with a source, a flight, a hit and what is left, that block and change each other. Growth: (c) by what an element lands in the round · (d) by level, carried between rounds · (e) none
Evidence:    filmed, the old moves were shells of light that appeared and vanished, and passed through each other. The crosshair's hold and tap were asked to be swapped.
Tradeoffs:   (b) more to read in a fight, and more to balance: ten kinds of meeting. (c) favours whoever is ahead; (d) muddies comparing the controls, which the arena is for.
Mobile fit:  no new gestures: a combination is your wall and then a motion; an answer is a motion in time. Crosshair: tap for the next enemy, hold for off and on.
Decision:    (b), one table for all of it (`CLASH`), for the regular controls too, in the arena. (c), with a switch to fix it. Flips: growth to (e) if the first hit decides rounds; the answer's 0.8 s if it comes by accident.
Verify by:   `qa/stories.js` · a playtest [unverified]

### D-030 A move takes time, everything can be stopped, and elements take hold of bodies            Status: proposed (asked for 2026-12-22; built in the arena, unverified under a thumb)
Question:    How do we stop spamming, make attacks from above answerable, and make what an element does to somebody real?
Player fantasy served:   weight: what I throw costs something, and what hits me is on me
Loop level:  moment → encounter
Options:     time: (a) a cooldown per move · (b) wind-up and rest by weight, and one breath for everything · (c) both. From above: (d) a separate "guard up" · (e) the wall you already have bends over you when something falls, and shots go up to meet it. Bodies: (f) a slow and a tint · (g) states with matter on the limbs, held, and a way out
Evidence:    after the second phone playtest: moves could be spammed, falling moves went over every wall, and Freeze only slowed the player (`HeroFighter.freeze` set `slowT`: a bug in all but name).
Tradeoffs:   (a) is 64 timers to read. (b) slows the first seconds of the arena. (d) is a gesture more. (g) takes control away, which is only fair if it is short, can be fought, and never comes twice running.
Mobile fit:  no new gestures. A motion made too early is kept up to 0.9 s, and keeps the stance it was made in. Held in ice, tapping is the way out.
Decision:    (b), (e), (g), for everybody alike (`TEMPO`, `ABOVE`, `STATE`). Flips: breath goes if the ring is never looked at; holds shorten if two seconds without control feels long.
Verify by:   `qa/stories.js time above states`, `qa/training.js 12` to `17` · a playtest [unverified]

### D-031 Duels online: a friend's code, best of three, one to four elements            Status: proposed (asked for 2026-12-23; built, unplayed between two real phones)
Question:    How do two people fight each other, at no cost, without tying the game to one host?
Player fantasy served:   my elements against yours
Loop level:  encounter → session
Options:     meeting: (a) a code · (b) quick match with strangers. Elements: (c) both the same · (d) each picks one to four, hidden until both are ready, free to change between rounds. Netcode: (e) the server runs the fight · (f) lockstep · (g) each phone runs all of it and decides what happens to its own player. Host: (h) Cloudflare's free plan, with our own stop at 70% of it · (i) any Node machine
Evidence:    chosen when asked: (a), (d), stop before the cap, switchable host. The fight is physics in floating point and not repeatable, so (f) would drift apart; (e) means the whole game on a paid server.
Tradeoffs:   (g) feels right to whoever is defending: a wall that stopped it on your screen did stop it. The attacker sees the harm a moment late, and now and then sees a hit that didn't count. A changed client could cheat: fine between friends, not for strangers or prizes.
Mobile fit:  the link opens straight into the room; no typing. A tab put away for a moment gets its seat back.
Decision:    (a), (d), (g), (h) with (i) kept working by its own test. With fewer elements, the motions left over go to the ones you have, so one element has sixteen moves and two have eight each. Regular controls and pausing are off in a duel. Flips: quick match needs (e), or a check on what phones report.
Verify by:   `qa/online.js` (also with `LAG=120`), `qa/unit.mjs` · two phones on mobile data [unverified] · whether one element holds up against four [unverified]

### D-032 Story creatures warn before they strike, take turns, and show a blow            Status: proposed (asked for 2026-12-23: "a fun battle"; built, unverified under a thumb)
Question:    Can a player on a phone see a creature's blow coming, and answer it, when several are at them?
Player fantasy served:   mastery: I got hit because I missed the sign, not because there was none
Loop level:  moment → encounter
Options:     tells: (a) as is · (b) light every animal as a Wielder is lit, and a hound crouches. Crowds: (c) every creature times its own blow · (d) attack tokens: a few at once, the rest circle, ready. Off screen: (e) nothing · (f) a mark at the edge toward a blow winding up
Evidence:    `Creature._pose` lit `model.ownMaterials.body`, which only Wielders had: the tell glow and the hit flash never showed on any of the twelve animals [verified, reading]. A Thornhound lunged from its 4.5 m ring at 9 m/s, about half a second, with no other sign. Each creature timed its own blow, so a pack of three and a flock could all land at once (`qa/battle.js` measures how many, tokens off). The camera frames only what you hold, and nothing showed a blow from behind.
Tradeoffs:   (b) one material per animal: no new draw calls, one more uniform set each. (d) a crowd feels a little less frantic; a player who likes being swarmed loses that. (f) one more thing on the screen, only while a blow is coming.
Mobile fit:  no new input. The mark sits inside the edge, clear of the thumbs' corners.
Decision:    (b), (d) with two at once, (f). A hit flares the element where the creature stands (once every 0.15 s at most, so a stream doesn't strobe), a creature struck hard recoils, and a kill rings. Numbers: `data/combat.js` (`COMBAT`). Flips: tokens to three if fights feel thin; the mark goes if it's never looked at.
Verify by:   `qa/battle.js` · a playtest (`playtests/PLAYTEST_03.md`) [unverified]

### D-033 The arena: spam costs more, blows are announced, and Fire and Water get out of the ice            Status: decided (breath and the way out chosen when asked, 2026-12-23; the numbers unplayed)
Question:    After the third phone playtest: how do fights stop being a matter of spamming, and how does being frozen stop being a wait?
Player fantasy served:   I saw it coming, and my own element got me out
Loop level:  moment → encounter
Options:     spam: (a) take breath out, as D-003 says · (b) keep it in the arena, dearer for the same move again, given back for answering a blow. Warnings: (c) the glow alone · (d) a ring that closes on whoever is about to strike, and one on you when it is time. Ice: (e) shorter for all · (f) faster taps with Fire or Water · (g) your own motion: Fire melts it, Water bends it off and throws it · (h) a way for every element
Evidence:    the playtest: the pace is all right; "kinda, mostly end up spamming the moves"; the ice should have a way out for Fire and for Water. The glow before a bot's blow was honest (never lit without a blow being made, measured) but small.
Tradeoffs:   (b) is a resource bar, which D-003 rules out: **this entry is a scoped exception to D-003, for the arena's motions only.** The story's own controls have none. (d) is more on the screen, only while a blow is coming. (g) makes Freeze weaker against Fire and Water than against Earth and Air; the bot tables will show by how much.
Mobile fit:  no new gestures. The rings are shapes that close, not only colours.
Decision:    (b), (d), (g), for everybody alike, bots too (`TEMPO.again`, `mix`, `read`, `WARN`, `STATE.out`, `SKILL.out`). Flips: breath goes if spamming still wins; the way out costs more breath if Freeze stops being worth casting.
Verify by:   `qa/unit.mjs`, `qa/stories.js states`, `qa/training.js 18` · `playtests/PLAYTEST_04.md` [unverified]

### D-034 The arena: carried by your own element, and fights that grow with you            Status: decided (hold to ride, four rides, skill opens moves: chosen when asked, 2026-12-23; the numbers unplayed)
Question:    How do moves stop feeling like sixteen buttons, and become something you are in control of from moment to moment?
Player fantasy served:   the ground, the water, the fire and the wind carry me where I want to go
Loop level:  moment → encounter → long term
Options:     to start: (a) swipe up and keep holding · (b) hold Jump · (c) starts and runs by itself, attack from it. How it grows: (d) doing a thing well opens a deeper one · (e) everything open · (f) choose a loadout
Evidence:    a phone playtest: "the move set is kind of limited", "each move should feel very different and like you have complete control". Two thumbs only, no element menu.
Tradeoffs:   (a) leaves no hand to attack with while carried: what carries you is the attack (what it runs into, what is under it, how you let go). It takes the place of Stone after Stone when a swipe up is Earth and other elements are chosen too; with Earth alone, holding any other motion still gives it. (d) could lock away what players had: so it only ever adds.
Mobile fit:  the left thumb steers as it always does; the right one, already down, goes up, down, and aside for a burst. Which element: the one last used, still in the hands; else the one a swipe up is.
Decision:    (a) and (d). Earth is heavy and runs away downhill on its own ramp; Water stops and turns at once; Fire is fastest, sinks, and is dear; Air bounces. All cost breath and a hard blow knocks you off (`RIDES`, `RIDE`). Six deeds open six things (`MASTERY`): an ending for each ride, Counter, Quick Hands. Online, everything is open to both. Bots ride too. Flips: attacks from the air join if players only ever ride to run away; the holds move if Stone after Stone is missed.
Verify by:   `qa/stories.js ride`, `qa/training.js 19`, `qa/online.js`, `qa/unit.mjs` · `playtests/PLAYTEST_05.md` [unverified]

### D-035 The arena: you read the opponent, not a ring            Status: decided (asked for 2026-12-23 after playing; the numbers unplayed)
Question:    How do you know a blow is coming, and which?
Player fantasy served:   I read them, and answered
Loop level:  moment → encounter → long term
Options:     (a) D-033's two rings, always · (b) no rings, nothing in their place · (c) no rings; the body and the element say it, and the rings are a beginner's setting, off
Evidence:    a phone playtest: "I actually don't like that … visual cues of their movements / the elements moving … the player must get better at recognizing things". Looked at without the rings, there was little to read: a computer Wielder held one pose for every move, and its element showed only as the move left.
Tradeoffs:   (c) is harder at first, on purpose. A computer Wielder now makes its move in the open from the start, as you do, so a hard blow takes it out of their hands: a little easier for whoever reads it.
Mobile fit:  outlines first, colour second: a phone shows a figure about 80 px tall. The element gathers in the hand and where the move will come from.
Decision:    (c). **Replaces D-033's rings as the default**; breath and the ways out of ice stand. Eight wind-ups by what is coming (`WINDUP`, `GATHER`), the same for you, the bots and whoever you duel online. Flips: longer wind-ups or bigger shapes if people can't tell a charge from a throw; the rings on by themselves in the Lessons if beginners quit.
Verify by:   `qa/training.js 18` · `playtests/PLAYTEST_06.md` [unverified]

### D-036 The arena: the way your thumb goes is the way the element goes            Status: decided (direction, steering, the down swipe and the list chosen 2026-12-23; the numbers unplayed)
Question:    What does each swipe mean, so that a move can be guessed before it is learned, and led once it has gone?
Player fantasy served:   I can do anything with it, and more the longer I practise
Loop level:  moment → encounter → long term
Options:     (a) keep the list, moves placed as they came · (b) direction means direction, for every element · (c) steer by tilting or a second finger · (d) steer with the thumb that is already down
Evidence:    a phone playtest: moves should make sense, swiping down did nothing, "control anything in the 3d space". Two thumbs only, no element menu.
Rule:        tap = straight at them · up = rises · sideways = sweeps across · circle = goes round · down = comes down. The stick: still = the plain move · toward = you go with it · back = it defends · in the air = the move made from above. One element: every direction is its own. All four: tap, up, sideways and circle pick the element as before, and down is the element used last.
Decision:    (b) and (d). Eighty moves, 16 of them new:

| | still | toward | back | in the air |
|---|---|---|---|---|
| Fire tap | Fireball | Flame Dash | Backdraft | Dragon Breath |
| Fire up | Flame Pillar | Rising Fist | Fire Wall | Rocket Jump (new) |
| Fire side | Flame Whip | Wheel of Fire | Fire Fan (new) | Twin Crescents |
| Fire circle | Ring of Fire | Ember Burst | Flame Cloak | Fire Swarm (new) |
| Fire down | Meteor | Axe Kick (new) | Fire Rain, as a curtain | Inferno |
| Earth tap | Stone Shot | Stone Ram | Gravel Spray | Stone Javelin (new) |
| Earth up | Boulder | Fissure | Stone Wall | Stepping Stone (new) |
| Earth side | Swinging Stone (new) | Rolling Boulder | Mud Pit | Shard Fan |
| Earth circle | Sinkhole | Quake | Stone Armour | Orbiting Stones (new) |
| Earth down | Falling Stones | Rock Fist | Stone Slide | Earth Slam |
| Water tap | Water Bolt | Water Drill | Water Cannon (new) | Ice Spears |
| Water up | Geyser | Tidal Wave | Healing Spring | Waterspout (new) |
| Water side | Water Whip | Wave Ride | Water Shield | Water Sickle (new) |
| Water circle | Whirlpool | Ice Ring | Mist Veil | Bursting Orb |
| Water down | Waterfall | Splash Kick | Undertow (new) | Downpour |
| Air tap | Air Bullet | Palm Strike | Backstep Shot | Gust |
| Air up | Lift | Rising Gale (new) | Wind Leap | Updraft |
| Air side | Wind Blade | Slipstream | Crosswind | Blade Storm |
| Air circle | Whirlwind (new) | Rush Past | Deflect | Eye of the Storm (new) |
| Air down | Downburst | Leap Strike | Pressure (new) | Falling Gale |

Combos:      Spike (up, then down: thrown up, then driven down) · Closing Ring (circle, then tap: the ring shuts) · Return Cut (sideways, then sideways the other way). A pair, then down, ends it: Freeze → Shatter · Firestorm → Fire Tornado · Lava → Eruption · Steam → Scalding Rain · Mud → Swallowed · Sandstorm → Buried. The 6 pairs and 6 wall combos stay.
Steering:    a stroke is done when it turns a corner, stops a moment and goes on, or is lifted. After that the thumb leads: across, it bends that way; up, it lifts or hurries; down, it slows, stops, comes back. Let go and it turns in at them. Held still: the jets and rides, as before; a jet follows the thumb.
Body:        a wind-up and a follow-through for each direction, changed by how you stand (replaces D-035's eight by kind of move).
Tradeoffs:   everybody learns the list again. A led shot flies at 0.6 of its speed, so there is time to lead it and to answer it. With all four elements Fire Wall can't be reached (up is Earth), so Walking Fire and Scalding Cloud need a mix without Earth. A swipe in the shape of an arc that goes on bending is taken for the start of a circle, not for steering: stop a moment, or turn the other way. With "moving doesn't change the move", down is still the guard.
Mobile fit:  one thumb casts and leads; the other moves. A thumb that rests 0.15 s and then drags leads a tapped move; at 0.38 s the jet starts (it was 0.26).
Flips:       steering that happens when nobody meant it (raise `MOTION.corner`), or led shots that can't be dodged (`STEER.home`, `STEER.turn`).
Verify by:   `qa/steer.js`, `qa/unit.mjs`, `qa/training.js`, `qa/stories.js`, `qa/online.js` · `playtests/PLAYTEST_08.md` [unverified]

### D-037 In the arena: only air lets you float            Status: decided (asked for after a phone playtest, 2026-12-24)

Problem:     every fall in the arena opened the story's glide, whichever element you fought with: five metres took 5.3 s, and an ordinary jump twice its time. Stepping Stone ended in a slow drift.
Decision:    the element you used last says how you fall. Air: the glide, as it was. Earth, fire, water: gravity (five metres in 0.7 s). It changes on the way down too, and by hand counts. Before the first move, air only if air is all you have. Waterspout no longer hangs at its top (it did for 1.1 s).
Unhurt:      a fall never hurts you in the arena. The glide had hidden that Rocket Jump lands near the speed that would.
Tradeoffs:   less time in the air for the moves of the air column, unless you hold air or jump twice. Opponents never floated; now neither do you.
Not changed: the story and every other scene. There the glide is how you cross gaps, and has no "element in hand" to ask.
Flips:       moves in the air become hard to get out in time (then a short hold while one is wound up, not a slower fall).
Verify by:   `qa/stories.js fall` · a phone [unverified]

### D-038 How you swing is how the move is made            Status: proposed 2026-12-24 (asked for: "how much control we can give the users with keeping it very intuitive, thinking about how each move actually works in real life and trying to match that"); built, unplayed by a person
Question:    How does a player get more control of a move without more to remember?
Player fantasy served:   it did what my hand meant
Loop level:  moment
Options:     (a) more strokes (diagonals, doubles, two fingers) · (b) a button or a charge for strength · (c) read more from the strokes there are: how fast, how big, which way it leaned
Evidence:    D-036: which way the thumb goes is understood, and eighty moves hang on it. But a stroke's speed, length, slant and a circle's direction were thrown away: a careful slow swipe and a careless flick made the same boulder. A throw, a punch and a swing differ in just these.
Decision:    (c). Three numbers, -1 to 1, with a wide dead middle: an ordinary stroke is the move as it was. Hard and quick trade, big and tight trade; a lean changes the way in, not the harm. What is ordinary follows your own thumb, within bounds.
Tradeoffs:   (a) more to learn, more misread. (b) a menu for the hand. (c) can happen unmeant: hence the dead middle, the words under the name, and a switch.
Mobile fit:  one thumb, the same strokes; timed by the touch's own clock, so a slow frame doesn't make a slow hand.
Online:      three more numbers with each move; a phone without them casts the ordinary one. Kept in bounds on arrival.
Flips:       strokes read as hard or leaned when nobody meant it (widen `SWING.pace`, `lean`); or everybody only ever playing hard, or only quick (`SWING.hard`, `quick`)
Verify by:   `qa/swing.js`, `qa/unit.mjs`, `qa/online.js` · `playtests/PLAYTEST_09.md` [unverified]

### D-057 A reason to come back: coins for how you fight, six cups, fourteen rivals            Status: decided 2026-12-27 ("make it so I want to play these tourneys, add a coin system or something, look at what the best system would be for this. I don't want a battle pass system")

Question:    what makes somebody press *Again*, a week from now?
Evidence:    · rewards that only loosely follow how you played wear out the wish to play; ones that follow it closely do less harm (Game Developer, "Reward fatigue") · in a study of 59 players more rewards made a game more enjoyable up to a point: too few was worse, plenty was no better than some (Johnson and others, 2018) · Mortal Kombat 11 was faulted for boxes with chance in them, too many currencies, and grinding for clothes (Push Square, 2019) · Brawl Stars dropped its boxes because players couldn't aim for what they wanted (Deconstructor of Fun) · Hades gives people who have finished it difficulty they choose themselves, and pays for it
Options:     (a) a battle pass: out, by request · (b) levels that make you stronger: out, since a fight between friends must not be decided by hours played (D-042) · (c) daily tasks and streaks: out, it is work, and punishes being away · (d) boxes with chance: out · (e) coins that buy looks · (f) cups with a rule of their own, and medals · (g) rivals who are somebody
Decision:    (e), (f) and (g) together. Coins alone run dry when the shop is empty; cups are something to be good at; rivals make the seven others matter.
Coins:       paid at once for what you did: a duel won, somebody brought down in the final, your place, and seven things done well (sent one back, hardly a scratch, by a hair, …), once each. Harder pays more. Losing twice isn't empty-handed. One currency, no real money anywhere.
Buys:        eighteen things to wear, prices in the open, each tried on before you buy. Looks only. Everything that was free before stays free.
Cups:        six, each the same tournament with one rule changed: Open, Single (one element each), Narrow (the ring closes at once), Glass (blows do twice as much), Great (a great move ready at the start), Masters' (the best four, after winning three others). A medal each: bronze, silver, gold, for how hard you had it. The crown is only for whoever wins the Masters' Cup.
Rivals:      your record against each of the fourteen, shown before you fight them.
In a fight:  nothing of it is on the screen.
Tradeoffs:   kept on the device only, so another phone starts from nothing.
Flips:       players hoard and never buy (prices too high, or nothing worth wanting: then colours for your elements), or play one cup only.
Verify by:   `qa/tourney.js purse cups`, `qa/unit.mjs` · `playtests/PLAYTEST_19.md` question 4 [unverified]

### D-056 The arena is a tournament: duels that lead to a final of four            Status: decided 2026-12-27 ("let's make the arena into a tourney style game of duels. With the final being 4 people versing each other")

Problem:     the arena was one fight and then another, with nothing to win. And a fight for four had to be fair and readable on a phone.
Question:    how do you get from many to four, so that a tournament is worth ten minutes even to somebody who loses their first duel?
Options:     (a) sixteen, straight knock-out: two duels and a final, but half of everybody is out after one minute · (b) everybody meets everybody, best four through: 28 duels · (c) eight; two wins and you are in the final, two losses and you are out
Decision:    (c). Everybody fights at least twice, nobody more than three times before the final, exactly four come through every time, and a first loss makes the next duel matter more. Nobody meets twice before the final. Alone, your first opponents are the gentler ones.
The final:   each for themselves, 12 m from the nearest. Bringing somebody down gives back a quarter of your health, so hanging back isn't best. Whoever won both duels starts with a third of a great move. The computer's fighters spread out: they weigh how near you are, who is on you already, and who hit them last.
The end:     a ring of light comes in from the stones (a duel's from 55 s, the final's from 45 s) and at last to nothing, so no fight goes on for ever and nobody wins by staying away.
The others:  fourteen named fighters, each with a look, elements and one line that is true of how they fight, in three grades.
Beaten:      you may watch the rest, the final too, which the computer's four really fight; or enter again at once.
Can't:       two duels at the same time on one phone, side by side, at 60 fps: each is a whole arena. Instead the others' duels are decided by how good each is, with luck, and shown on the board; only what you are in, or watch, is fought.
Measured:    a duel between two of them about 40 s, the final about 66 s; no place in the ring wins more than the others; four fighters and the ring take 2.6 ms of a frame where two take 1.1, on a processor four times slower than the test machine's.
With friends: up to eight in one tournament. The referee (`net/Cup.js`) doesn't know where it runs: alone on the phone, with friends on the server. Measured with two browsers in one final: at most 17 words a second from the busier phone, where the server takes 40.
Flips:       three on one in the final feels unfair (then `BOT.crowded` up), or a tournament feels long (then `RING.from` down).
Verify by:   `qa/tourney.js`, `qa/unit.mjs` · `playtests/PLAYTEST_19.md` [unverified]

### D-061 Roblox gets the arena, written again, and not the story            Status: proposed 2026-12-27 (asked for: "let's make the elemental game into a Roblox game"); built, unplayed by a person

Question:    What of ELEMENTAL is worth having on Roblox first?
Player fantasy served:   my hand is the element, and my friends are here
Loop level:  moment → session
Options:     (a) a thin copy of everything · (b) the story, as chapters · (c) the arena, small and whole, for six with bots
Evidence:    `roblox/docs/PLAN.md`: phones and rows of buttons; Roblox counts a first visit under a minute against a game, and days played with friends for it. The arena's strokes are the one thing nobody there has
Decision:    (c), in `roblox/`, sharing no file with the web game. The same strokes, tested against the web's own reader. Sixteen moves of about a hundred and forty; six reactions; four great moves; a taught first minute.
Not sold:    strength. Ranks show, and do nothing.
Tradeoffs:   two codes to keep. The arena's newer things (own moves, subtypes, rides, moves in the air) are left out until people know the sixteen.
Flips:       nobody comes back after one evening (then what you keep comes before more moves), or six at once is a muddle on a phone (then duels first).
Verify by:   `roblox/tests/` · `playtests/PLAYTEST_20.md` [unverified]

### D-055 The title is you, and you see who you are making            Status: decided 2026-12-27 ("Let's make it 100x better")

Problem:     the title was a stone and a menu; the creator was four rows of colours beside a picture that didn't show them. The arena already had a far better one (D-049), and the story's hero could not wear it.
Decision:    you stand before the Watchstone with water, stones, fire and wind going round you, drawn by the arena's own matter. *Begin* brings the camera to you, and the nine choices of *My look* are on you as you touch them; a finger turns you. Whoever you made is who walks into Veyra, and is also your fighter in the arena.
Kept:        saves from before keep their look. The builder's links show only with `?dev`.
Tradeoffs:   the title draws about as much as a small scene. It stops the moment a chapter loads.
Verify by:   `qa/you.js`, `qa/prologue.js` · `playtests/PLAYTEST_18.md` [unverified]

### D-054 Faces on the models we have            Status: decided 2026-12-27 (MASTER_PLAN top twelve, 6)

Can't:       film-like faces: a face is about 200 triangles of flat colour with no skin to stretch, and skinned heads would mean new models for some sixty people.
Instead:     what an eye reads at five metres: lids that close, eyes that go where the head can't yet, brows, and a mouth in two lips that opens with the words. Four small joints, no texture, the same for everybody (`art/Face.js`).
How:         nine moods set by what is happening (a blow, a shout, a question, being near somebody who is glad). The mouth moves to the length of the line while it is on the screen, and stops with it.
Tradeoffs:   it isn't lip sync: there are no voices to match.
Flips:       it looks odd on a phone rather than alive (then keep the blink and the eyes, and drop the mouth).
Verify by:   `qa/you.js face` · `playtests/PLAYTEST_18.md` [unverified]

### D-053 Music written as notes, played by instruments made in code            Status: decided 2026-12-27 (MASTER_PLAN top twelve, 10)

Question:    How does a game with no audio files, sold as our own work, get an orchestra?
Options:     (a) buy or license tracks · (b) generated recordings · (c) plain oscillators · (d) instruments worked out from numbers, and a score that plays them
Can't:       recorded players: there are none here, and a file for each of twelve pieces at three levels is 60 MB or more on a phone, with a licence for each. Also can't: hear it. Nobody who made this has ears.
Decision:    (d). Fifteen instruments made when the game starts, off the main thread: plucked strings (Karplus-Strong), held ones, voices and horns (PADsynth), struck ones. Twelve pieces as readable notes (`data/music.js`), all written for this game. Each has layers: calm, uneasy, a fight, a boss. A fight brings the drums and horns in at the next beat, and it settles over the seconds after. It goes down under words, and has its own slider.
Instead of ears: measured. Every instrument is in tune to within 7 hundredths of a semitone; every bar is full and opens on a note of its chord; every piece at three levels never clips, never falls silent, gets fuller as it gets worse, and what sounds is in its key; and enough of a fight is above 200 Hz to carry on a phone's speaker.
Tradeoffs:   it will not be mistaken for a real orchestra. 22 MB of memory once made. The first seconds of the title may be quiet while they are.
Flips:       Caleb dislikes the sound of it: the notes are the music, so the same pieces can be played by bought instruments, or handed to a person.
Verify by:   `qa/music.js`, `qa/unit.mjs` · `playtests/PLAYTEST_18.md` [unverified: nobody has listened]

### D-052 The arena's moves in the story's fights            Status: decided 2026-12-27 (D-027, phase 2)

Question:    The arena has 147 moves and the story had about ten. How do they get into the story without taking the world away from your hands?
Options:     (a) the arena's controls everywhere · (b) a switch the player sets · (c) locked on to an enemy, the arena's; otherwise the world's · (d) leave it
Decision:    (c). Touch something that means you harm and you are locked on: tap, swipe, circle, hold till it sparks. When it is over, or you tap the crosshair, your hands are your own again: grab, pour, light, lift.
Yours as you grow: only elements you have been *taught* (the wild fire of the first night stays wild); one element alone has all four strokes; as strong as your Power; special moves from Control 3; great moves late. Your moves and sets from the arena come with you.
Creatures:   what stops each is still its own affair (D-032): a golem shrugs off fire till water sets it. Asleep, yielded, or none of the story's business: not a target. Bosses are never held still, and give way to blows less.
Rejected:    (a) puzzles are done by hand, and strokes can't carry a hoop; (b) nobody finds a switch.
Tradeoffs:   story fights are likely easier; creatures' health is as it was, except that bosses take 0.6 of a blow.
Flips:       people lose track of which hands they have (then a clearer frame round a fight), or fights end too soon (`FIELD.boss`, creature health).
Verify by:   `qa/field.js`, the story's probes, `qa/playthrough.js` · `playtests/PLAYTEST_18.md` [unverified]

### D-051 A special move is held until it sparks            Status: decided 2026-12-26 ("We shouldn't need another button beside jump to be able to do the special moves. Let's figure out a way to do it with out doing anything else like a new button."); built, unplayed. Arena and duels only. Replaces the star of D-050; the moves are the same.

Question:    How does the one thumb that taps, swipes and circles also say *special*, with nothing new on the screen?
Player fantasy served:   I gather it in my hand, and then I let it go
Options, and what each breaks:
             (a) a slow stroke: slow already means hard (D-038), a circle is always slow, and whoever draws slowly makes one every time
             (b) the same stroke twice: can't open with one, and a string is made by repeating (D-036)
             (c) two fingers: the other thumb is walking, so it takes a second finger of the same hand
             (d) pull back, then swipe: nothing to pull back for a tap or a circle, and it is a swipe down
             (e) a longer or bigger stroke: big is already how far it reaches (D-038)
             (f) let the ordinary move charge up by itself: then it is not yours to choose
             (g) hold still until it sparks, then make the stroke
Decision:    (g). One rule to tell somebody: *hold your thumb till it sparks, then make your move.* It works the same for all five, and the wait is what a stronger move ought to cost.
What gave way:   keeping an element up (hold a tap) comes 1.1 s after the thumb is down and no longer 0.4, as long as there is breath for a special move. Below that it is as it was. Leading a tap still begins at 0.15 s, and has until 0.32.
Shown by:    a ring that closes round the thumb and lights up, wider than a thumb; the element's other self in the hands; a tick; the list.
Verify by:   `qa/subtypes.js spark`, `qa/training.js` 12 to 17 · `playtests/PLAYTEST_17.md` [unverified]
Falsify:     special moves by accident when he meant to lead a tap (then `SPECIAL.holdMs` up); or he waits for a spark that has already gone over into the flame (then `waitMs` up).

### D-050 Lightning, ice, lava and crystal            Status: decided 2026-12-26 ("Let's make even more moves. The moves all need to feel like they match the swipe that they correspond to, they should give the players more capabilities to control everything ... I want more combos, we can start going into element subtypes and such while still keeping a simple and easy to understand UI. I don't want this so confusing a 10 year old couldn't figure it out ... we haven't even touched lightning yet. The sub types I think should take more breath, then optimize them for gameplay."); built, unplayed. Arena and duels only.

Question:    How do twenty more moves and twelve more combinations fit under a thumb that a ten year old can follow?
Player fantasy served:   my element has something stronger in it, and I can reach for it
Looked at:   Spellbreak (two inputs, and everything combines), Magicka (deep, and nobody remembers it), Fantasy Strike (one input a move), Nielsen Norman on children (big targets, one action a control)
Options:     (a) a second ring of element buttons: eight to tell apart in a fight · (b) more ways to stand or to swing: already full (D-038) · (c) a subtype you put in your set: nobody would meet it · (d) one sign that makes any stroke special
Decision:    (d), since replaced by D-051 (no button). The star beside Jump: start a stroke on it, or tap it and make the stroke anywhere. The same five strokes, one row each, whatever you are doing with the left thumb. One rule to tell somebody: *the star makes it special*.
Which:       air: lightning · water: ice · fire: lava · earth: crystal. Each has one thing nothing else does: there at once and jumps · adds up · stays on the ground · stays in them. Lightning is air's because a storm is.
Cost:        1.6 times the breath of a move of its weight, and three tenths of a breath to begin (D-033 stands: repeating one leaves you winded).
Pairs:       every two of the eight make something. Twelve have a row of their own; the rest are what their elements make, so nothing has to be learned twice.
Also:        six of the 127 did not go the way they are swiped; they do now (`TRAINING.md`).
Kept out:    subtypes are not offered for a place in your set, and do not take up a held stroke; the star is the only way to them.
Tradeoffs:   (gone with D-051) one more control on the right. It is beside Jump, 62 px, and clear of everything, held either way.
Measured:    bots, about 200 rounds: normal 43 seconds in the middle (as before), hard about 30. A special does 4 to 9% of a bar when a bot makes it, an ordinary move about 5.
Falsify:     he never touches the star; or uses nothing else; or asks which stroke makes what.
Verify by:   `qa/subtypes.js`, `qa/unit.mjs`, `qa/online.js` · `playtests/PLAYTEST_16.md` [unverified]

### D-049 Your sets and your own fighter, in the arena and online            Status: decided 2026-12-25 ("Let's make it so people can have their move sets they make/ edit their move sets for online mode as well." · "Can we also customize our characters for online play?"); built, unplayed. Arena and duels only.

Question:    What of you should the other phone meet?
Player fantasy served:   that is me in there, and I brought what I made
Was:         a duel used the set you had on, but the lobby showed elements and nothing else. Both of you looked like the element you picked first.
Decision, sets:   the lobby has your three sets, their elements, and My moves, before a round and between rounds. It is the same set as in the arena, not a copy: what you change there is changed. Changing anything takes back Ready.
Decision, time:   60 s to choose was made for four buttons. It is now 60 s since your last change and four minutes in all, with the last 20 s counted down when the other is ready. The waiting phone counts, so the server is as it was.
Decision, look:   nine choices (skin, hair and its colour, face, head, clothes, tunic, cloak, metal). Looks only, and never size: whoever is smaller would be hit less. No name to type and no picture to upload, so nobody can send anybody anything unkind.
Told how:    one word as a round begins: nine small numbers, each checked against the list. A phone on an older version says nothing, and is shown in its element's colours as before.
Tradeoff:    your first element no longer shows in what you wear once you have made a look. It is written over your head, and the stone at your belt lights in the element in your hands.
Falsify:     he doesn't open My moves in a lobby; or can't tell what the other one fights with.
Verify by:   `qa/online.js`, `qa/sets.js look` · `playtests/PLAYTEST_15.md` [unverified]

### D-048 The arena held upright, and nobody stays up            Status: decided 2026-12-25 ("Can we also zoom out the camera for when playing vertically so the player can see the arena and fighting a bit more?" · "Also weird glitch where I keep on just floating up. Make sure there's no way for me to just keep floating. I think it's after the fissure move is used against me."); built, unplayed. Arena and duels only, but for the climb itself.

Decision, camera: upright, 9.6 m off (6.6), 0.27 up (0.15), 57° (47°): you are a fifth of the picture's height (was two fifths) and stand above your thumbs. It goes over by the shape of the picture, so turning the phone turns the view. On its side nothing changes.
Cause of the float: a climb onto a ledge carries the body with no weight. Being frozen or knocked over on the way ended the climb and left the body so. The next thing to throw them up (a Fissure most of all: it throws straight up, 10 m/s) sent them up for good. Any hold did it, on any wall, block or crate.
Decision, float:  only `letClimb` may end a climb, and it gives the weight back; the hero looks every frame. Besides that, a limit for whatever comes next: 3.2 s off the ground, and they come down (`ALOFT`). No fire lifts a glide in the arena. The rising air a Walking Storm leaves takes you up once, not again and again.
Falsify:     he floats up again.
Verify by:   `qa/tricks.js aloft` (it fails on the build before), `qa/arena.js upright` · `playtests/PLAYTEST_14.md` [unverified]

### D-047 A round of 30 seconds to a minute, and no teleport            Status: decided 2026-12-25 ("Well I was saying that the rounds are currently lasting about 15-35 seconds, I'd rather they last between 30 seconds to a minute. I think let's get rid of the teleport, it's a bit too confusing for players when someone else does it."); built, unplayed. Arena and duels only.

Question:    How do rounds get twice as long without hits feeling half as hard?
Player fantasy served:   a fight with a beginning, a middle and an end, in which I always know where everyone is
Corrects:    D-046 took 15 to 35 seconds for the length he wanted. It was the length he had.
Options:     (a) weaker moves: every blow breaks, throws and shakes by its harm, so all of it would go soft · (b) slower moves: worse to play · (c) the same blows, and a bar that goes slower.
Decision:    (c). One number, `ROUND.toll` 0.52: the share of a blow's harm that comes off the bar, both sides alike, healing too. II at 50 and III at 125 harm (about 11 and 23 seconds); a great move asks half as much again (450 given or 660 taken) and does 1.4 times as much, so it still counts; a standing stone 40 (was 30). A hard bot hits 0.72 as hard (was 0.9): it is hard by what it does.
Measured:    bots, 13 to 22 rounds each: normal about 40 seconds, most 33 to 43 (was 20); hard 25 to 30.
Out:         Trade Places. No other move takes anybody from one spot to another at once; `qa/tricks.js` holds all 127 to it. Burrow stays: the ground humps up over whoever is under it, all the way.
Falsify:     his rounds against a normal bot fall outside 30 to 60 seconds; or somebody asks where the other one went.
Verify by:   `qa/tricks.js` · `playtests/PLAYTEST_14.md` [unverified]

### D-046 Power that fits a round, and eight tricks            Status: proposed 2026-12-25 (asked for: "let's just make sure the bring down a stone just works when I have earth selected. As well as rolls a bit longer. Then let's see what other moves we can add. And see how we can do for power scaling for all of the moves and such. Most of my rounds in the arena last 15-35 seconds."); built, unplayed. Arena and duels only.

Question:    What is each move worth in a round that lasts 15 to 35 seconds, and what should a new move add?
Player fantasy served:   I am stronger at the end of this fight than at the start; and I have something up my sleeve
Evidence:    every move thrown at somebody walking about, and 48 rounds between bots, on a clock without pictures. Before: quick fire shots did up to three times the harm a second of the big slow ones; what falls hit a walker one time in six; an element came to II at about 15 seconds or never, and to III in none of the 48.
Decision, power:   one scale by how long a move takes: about 10, 15, 20 to 24. What falls leads a walker. One power for each fighter in place of one for each element, from harm given and half of what is taken: II at 25, III at 62 (about 6 and 13 seconds), ×1.18 and ×1.4 (was ×1.22, ×1.5 at 45 and 120). A great move asks for a little more (300 given or 440 taken).
Decision, stones:  only whoever has earth among their elements can bring one down; its blocks roll 34 and 27 m, slowing to a stop.
Decision, moves:   eight, two for each element, each a rule the arena didn't have: something that sticks, a decoy, a shot from behind, going under, a hazard that follows, a leash, trading places, an echo. They are in *My moves*, not on the usual strokes.
Gives up:    an element you favour no longer grows ahead of the others; changing elements mid-round now costs nothing.
Online:      each phone still says only what happens to its own player. Trading places goes by where each stood before the other's phone moved them (`Rival.before`).
Untested:    a real thumb; whether half for what you take feels like a comeback or like being robbed.
Falsify:     rounds fall outside 15 to 35 seconds for a player who wins about half; or one of the eight is in every set.
Verify by:   `qa/tricks.js`, `qa/sets.js`, `qa/online.js`, `qa/control.js` · `playtests/PLAYTEST_14.md` [unverified]

### D-045 What isn't yours, in your hand            Status: proposed 2026-12-25 (asked for: "Let's talk about what other moves there could be that make the game give the player more control of what happens in the game"; from five ideas he chose "Draw it / Take theirs / Bring down a stone"); built, unplayed. Arena and duels only.

Question:    You can already steer what you send. What else that happens in a fight could be up to you?
Player fantasy served:   I decide what this fight is made of: what flies, where the walls run, what falls
Decision:    three things the thumb can take hold of, each begun by something it already does, so no stroke changes and there is no new button.
Take theirs: a thumb on what they threw, in the air, and it is yours (`Take.js`): it hangs there, goes under the thumb, up the glass is further off; let go, it flies at them; dragged onto somebody, it strikes them there. Any element, a wave or a boulder rolling too, and all of what was thrown together. It costs breath while you hold it, and the heavy ones answer slowly. A ring marks what can be taken. A finger already down for a moment catches what comes by.
Draw it:     a wall made with the thumb still down goes on from its end along the line the thumb draws (`Drawn.js`): 13 m of stone, fire or wind, or of ice after an Ice Ring. Each step is an ordinary piece of wall, with a third of its strength. Stone coming up under somebody throws them aside, and it never closes on anybody. Resting after such a stroke starts the wall, where after others it starts a ride or a flame.
Bring down a stone:   a thumb resting on a standing stone loosens it; drag to point it, let go, and seven metres of it come down there (`Topple.js`). Two blocks lie where they fell and two roll on into the ring; all four are cover until the round is over. Five in a round, for everybody together.
Gives up:    a wall no longer slides after the thumb once it stands (D-036); drawing took that place. Locked on, catching a shot into the game's own hand (D-032) gave way to taking it; with targeting off that is as it was.
Bots:        a good one takes your shot now and then, draws its walls round you, and brings a stone down on you. You see all three coming.
Online:      each is told as it happens; each phone still says only what happens to its own player.
Untested:    a real thumb. Whether a shot can be caught at full speed on a phone (it is in the air for a third to two thirds of a second), and whether a stone behind them is ever held by mistake.
Falsify:     nobody takes a shot in ten minutes of duels; or strokes turn into something else and nobody knows why.
Verify by:   `qa/control.js`, `qa/online.js`, `qa/training.js 12-17` · `playtests/PLAYTEST_13.md` [unverified]

### D-044 A place worth fighting in, moves worth looking at            Status: proposed 2026-12-25 (asked for: "Let's see what we can do for our regular moves as well to make them feel real and extraordinary. Let's make a completely visually appealing game. Also, the special moves should take a while to charge up"); built, unplayed. Arena and duels only.

Question:    Why did the ordinary moves look like less than they are, and what would make one blow feel like one?
Player fantasy served:   it was me who did that
Found, by filming all 120:  noon light from above, so nothing had a shape; a camera so far off that a shot was a dot; a bare floor that answered nothing; explosions of see-through sprites, with no body to them; rocks like dice; and a blow that changed a number and nothing else.
Decision:    look at the whole picture, not at 120 effects.
The place:   a ring of standing stones at sunset (`Stage.js`): low sun, long shadows, eight bowls of fire, a floor laid in rings with runes cut in it. The stones stop shots and people. The floor is part of the fight: a strong blow lights its lines from where it landed outwards, in the colour of what did it.
The matter:  `Bursts.js`. Fire, dust, spray and steam are solid billows that swell and are eaten away, lit by the sun, not smoke pictures. Water goes up in ropes and comes down, and a wave has a lip and breaks. Stone is cut in flat faces. Whatever moves fast leaves a line: a shot, a hand, a body. That shows the shape of the swing.
The weight:  a strong blow (12 and up) stops the world a moment, brings the camera in, and bends whoever it hits the way it came. A weak one does none of it, or none of it would mean anything.
The charge:  a great move took a round. Now it is about a minute of hard fighting, two if you hang back; it stays with you from round to round; thirds are marked and told; and whoever has one gathering shows it on their body, so it can be seen coming.
Numbers:     no move's harm, reach or speed was changed, so D-036 and D-042 can still be judged as they are.
Phone:       two more draw calls for all of the matter, and the whole place about ten. A solid billow is drawn once a pixel where twenty sprites were drawn twenty times.
Untested:    a phone's graphics chip; whether the camera coming in is welcome fifty times in a match.
Falsify:     somebody turns away from the shaking, or can't find the other fighter against the sunset.

### D-043 Great moves            Status: proposed 2026-12-24 (asked for: "Let's really see what we're able to do, push the possibilities of what moves can be done. Those were good, but they can be amazing"); built, unplayed. Arena and duels only.

Question:    What kept 120 moves from being amazing, and what is a move that is?
Player fantasy served:   I moved the river
Problem:     every one of them lasted about a second, was the size of a person, left the ring as it found it, and was seen by a camera that never moved. More of them would have been more of the same.
Options:     (a) better effects on what there is · (b) a cutscene: press, watch, damage · (c) one move of each element at another scale altogether, that you go on steering · (d) a fifth stroke, or two fingers, for it
Decision:    (c). The Mountain's Hand, The River Wakes, Second Sun, The Walking Storm (`Great.js`, `GreatLook.js`, numbers in `data/training.js` GREAT). Fighting fills a sign beside the crosshair: harm dealt, harm taken, answers. Press it and it rises; it goes where the thumb goes; let go and it comes down there. Up to six and a half seconds, all of it yours to aim.
One rule for four: a mark on the ground follows the thumb. Each follows as heavily as it is (stone lags and overshoots, a sun drifts, a river is quick). So it is learned once.
It leaves something: the fist stays as cover; the ring floods, with real waves, and can be frozen; the sun digs a crater full of melted stone; the storm leaves air that lifts whoever steps in. For both sides.
It takes things up: led over fire, water or ice, a storm is a Firestorm or a Waterspout, the hand glows through, the river freezes where it breaks. Any ordinary move that leaves fire or water sets that up.
Two of them:  can stand at once, and be led into each other. The elements settle it (`Clash.meet`), and which came at the other harder. Bringing yours back between you is the defence.
Fair:        whoever leads it stands still and can do nothing else, and loses it if struck for 18. It can be run from, ridden away from, blocked, or answered. All its harm to one person is capped (40, and 12 more from what it left burning). Nothing is unlocked by hours.
Its own light and camera: the sky goes over to it for as long as it stands, and the camera goes back and down, or a phone would show its ankles.
Bots:        normal and hard raise theirs, lead it at you as well as they can aim, and run from yours. Easy never does. Lessons: one step, last.
Online:      begun, led, let go and lost are four small words; what it does to you is reckoned on your own phone, as every blow is. If two meet, the first seat's phone says how it went, for both.
Rejected:    (a) polish on a one second move is a one second move; (b) nothing to do is nothing to feel; (d) a stroke more to tell apart, and two fingers cover a phone.
Tradeoffs:   it stops being a small fight for six seconds. It hides a good part of the screen from the other side, which is the point, and could be too much.
Flips:       rounds become waiting for the sign (then it fills slower, or not from harm taken); or it always hits (then it follows more slowly).
Verify by:   `qa/great.js`, `qa/online.js`, `qa/training.js 12-17` · `playtests/PLAYTEST_11.md` [unverified]

### D-042 Your own moves            Status: proposed 2026-12-24 (asked for: "see what else we can do for moves and move sets, I feel like we can do more customization even have even more moves"); built, unplayed. Arena and duels only.

Question:    How far can a player make the moves their own before the thumb stops making sense?
Player fantasy served:   this is how *I* fight
Options:     (a) more moves on more strokes · (b) any move on any stroke · (c) more moves than strokes, each only on a stroke that goes its way · (d) points to spend, moves to unlock
Decision:    (c). Two more moves for every stroke of every element (40, so 120), on nobody's thumb until they are put there. A place (stroke, how you stand) takes any move of that element made with that stroke. So up still rises and a circle still goes round (D-036), whoever made the set. A stroke can also be given to another of your elements; one left without a stroke trades.
The new ones: each does something none of the eighty did: comes apart on the way, comes back, skips along the ground, waits over your shoulders, lies in the ground as a trap, walks from you to them, comes from both sides, drains, hides you. None is worth more than the others (unit).
Kept:        three sets, each with its own elements. Only what differs from the usual list is saved, so a later change to a usual move reaches everybody.
Fair:        a dive can only be put in the air (its harm is paid for by getting up there). A trap can be seen, takes 0.6 s to be live, three at most, 9 s each. What goes every way at once, or in a row, hits nobody twice.
Bots:        *Same as you* has your set. Otherwise a normal one brings about a quarter of new moves, a hard one half, an easy one none. They know what each is for (`Sets.js`, `role`).
Lessons:     teach the usual list, whatever is in your set: their steps are about particular moves.
Rejected:    (a) a seventh thing for the thumb to tell apart; (b) nothing left to read, for you or for whoever you fight; (d) a fight between friends decided by hours played. The arena gives everything at once.
Tradeoffs:   twenty places are a lot to fill: *Surprise me* deals them, and nobody has to. The other side can't know your list in a duel; they see the move coming, not its name.
Flips:       everybody ends up with the same four moves (then those are too good), or nobody opens the screen (then the new ones belong in the usual list).
Verify by:   `qa/sets.js`, `qa/unit.mjs`, `qa/online.js` · `playtests/PLAYTEST_10.md` [unverified]

### D-041 The arena's screens: the match in one place, and no sandbox            Status: decided 2026-12-24 (asked for: "get rid of the sandbox, the training arena is a lot better … make it easier to navigate, less buttons. Make it easier to change my elements and the opponents elements")

Problem:     the setup was one drawer of about 45 buttons, four screens long, with your elements half way down and theirs further. Changing one took finding it, and two touches in the right order. The element rings on screen looked like buttons and weren't.
Decision:    who is fighting is one screen, laid out as the fight is (you left, them right), with no scrolling on a small phone. What is on screen is what opens it. A touch on an element replaces; mixing is asked for. Everything about how it plays is a switch, in the menu.
Sandbox:     off the title. Its scene stays as `?scene=courtyard`, because about fifteen tests are played in it. Practice, with locking on turned off, is the same free play.
Dropped:     "one each" for their elements; the results kept side by side for each way of moving (D-026 is decided).
Tradeoffs:   the match pauses the fight, so changing an element is three touches and not one. One touch, on screen, would be hit by accident mid-swipe.
Flips:       people change elements in the middle of fights (then a quick wheel on the You button).
Verify by:   `qa/training.js 1 10` · `playtests/PLAYTEST_09.md` [unverified]

### D-040 The story's joints            Status: proposed 2026-12-24 (asked for: "make the story mode make even more sense, from challenges to scripts"); built in five PRs, unplayed by a person. (039 is left free for the fights.)
Question:    Why does each place ask for this, now, from you?
Player fantasy served:   I understand what's going on, and what I learned is what's needed
Loop level:  session → campaign
Options:     (a) leave the plot, fix lines · (b) rules every beat has to pass, and mend what fails them · (c) restructure the acts
Evidence:    `AUDIT_STORY_2026-12.md`: a drill already finished when you reach it, two lessons never used in the place they lead to, 35 flags set and never read (20 of them choices), 9 moves given with no lesson
Rules:       1. A place asks for what the last one taught. 2. A move is taught once, by someone, in words, in the place that needs it; before that it can be **lent** for a step. 3. Each place adds one new fact about the man in grey, and never repeats the last. 4. If the player chose it, somebody mentions it. 5. Whoever turns up has a reason.
Canon:       The Oruun stones share one load. He cut them in spring. A cut stone stands until the weight finds it: Veyra's went first and the weight moved to the next, so each fails about when you arrive, and whoever cut them knows the order. He kept four wedges, one of each kind (the Watchstone, the Tidestone, the Kilnstone, the Windstone); Veyra's he only loosened, because a stone about to go rings for a Conduit and he needed to find one.
The facts:   Veyra: it was cut · the Gate: the stones lean on each other · the river: he hides the cut · the Watchstone: he knew about you before you did, and Cael knows the hand · the Cistern: his own fire gets away from him, and he's kind (Caleb's call, 2026-12-24; nobody names him) · Saltmere: he knows the night, and warns people · the Cold Forge: what a wedge is for · Cindrel: a scholar, one of each · Skyreach: Cael's teacher · Halcyra: inside the palace, his name cut out · the Heart: his name · the Rotunda: why
Decision:    (b)
Tradeoffs:   more variants of lines to keep true; `scripts/story-graph.mjs` keeps them honest in CI. Someone who skips dialogue loses more than before (the "What we know" page is the answer to that).
Mobile fit:  no new gestures; one more short task in Saltmere, Cindrel and Skyreach.
Flips:       players who feel led by the hand, or a place that drags with the extra task
Verify by:   `scripts/story-graph.mjs`, the story's probes, `qa/playthrough.js`; then a person [unverified]

### D-058 The Climb: one life, floor after floor, each a little harder            Status: decided 2026-12-27 ("a mode where winning lets me continue and such and I want to get as far as possible with the challenges slightly getting harder as it goes on")

Question:    what makes "one more floor" worth it, when every floor is a duel you know?
Options:     (a) more health for them, floor by floor: out alone, a longer fight is not a harder one · (b) a new difficulty every few floors: out, that is a wall and not a slope · (c) every number a little, every floor, and the fight itself changed now and then · (d) gifts to choose between floors, that make you stronger: not now; the slope has to be right without them first
Decision:    (c). How they fight runs smoothly from Easy through Normal to Hard over twenty-one floors, and past that they hit harder, take more and wait less, for ever. Every third floor of five has a cup's one rule; every fifth is four in the ring or two against you.
Health:      it goes with you. A win gives 30 of 100 back, a fifth floor all of it. So a floor won badly costs you the next one, and the fifth is something to reach.
Leaving:     never loses it. A page closed, or a fight left, goes on from that floor, with the same one waiting and the health you came with. You can so try a floor again by leaving it: alone, that hurts nobody.
Pays:        coins by the floor (D-057), more the higher, twice on the fifth, and more again for each floor further than you have ever been.
Would change it: he always stops at the same floor (the slope has a wall in it), or the first five bore him (start higher up, once you have been there).

### D-059 Your record: what you have won, where you begin            Status: decided 2026-12-28 ("something to track wins and such? It should be displayed on our Home Screen or a tournament Home Screen")

Question:    what do you want to see before you play again?
Decision:    one line, twice: on the title under *Tournament*, and on the tournament's first screen, where a touch opens the page of it all: tournaments won, highest floor, wins over rivals, fights in a row, online duels, medals, the last eight, and friends by name.
Not:         a table of everybody. It needs names and scores kept on the server, and anybody can send a score that isn't true, since each phone says what happened on it (D-031).
Kept:        on this device, in this browser, like the coins. Another phone starts from nothing.
Mended:      the count of tournaments. One that ended with the same fight as the one before it, which is every final, wasn't counted until the page was loaded again; and one you lost and watched to the end was counted twice.

### D-062 Boosts: one of three before every fight, and coins open more of them            Status: decided 2026-12-31 ("Let's look into ways of making this game more repeated play"); built, unplayed by a person

Question:    why play the same tournament again, and what are coins for? ("once I get out of a fight, they just kinda sit in the top corner")
Decision:    before every fight after the first you take one of three boosts, and it stays with you to the end of that tournament or climb. No two runs are fought the same way. Nineteen of them (`data/boosts.js`): nine from the start, ten that coins open, for good. Rivals get them too, and you see which. After a tournament the coins are counted beside the next one they open.
Changes:     D-057's "coins never buy strength". They buy more to choose from, not a stronger fighter: everybody in the ring has as many as you. Online with friends there are none.
Not:         a battle pass, a daily reward, anything that runs out while you are away.
Flips if:    one of them is always the right choice (then its number, not the idea).

### D-063 A tournament ends in the next match, not in a lesson            Status: decided 2026-12-31 ("clean up how tournaments end and where the player gets spit back out")

Question:    where do you go when it is over? Before: into the arena behind the board, at lesson 1 of 58.
Decision:    one screen, read from the top: what happened, and your medal; what it was worth, and the boost that opens, with a touch; and one next match, by name, with the reason for it: whoever knocked you out, first (*Take on Petra*); a cup you haven't won; the same one harder; the climb. *Done* is the tournament's first screen, and from there Back is where you came from.
Why one:     a list of things to do is a menu. One name is a reason.
Flips if:    people press Done more than the button.

### D-064 Two players on one screen, each with their own half            Status: decided 2026-12-31 ("Split the screen", "Make it so I'm able to change how the screen is split as well easily")

Question:    how do two people fight on a laptop and a projector?
Decision:    title → *Two Players*. Two Xbox controllers (or one and the keyboard, or phones, D-065), a half each, side by side or top and bottom. One button changes it at any moment, for both, and it is remembered. First to three rounds. Whoever loses a round takes a boost; whoever loses the match chooses the next one's rule; a tally of the evening stays up.
Buttons:     B fire's stroke, Y earth's, X water's, A air's, by the colours they have; RB the strike down; LB jump; LT takes what comes at you, or with a stroke is its special; RT the great move; the right stick leads what you sent; View splits; Menu pauses. Kept down, a stroke is kept up.
Side by side first: seen at 4:3, 16:10 and 16:9 both work. Side by side shows you head to foot; top and bottom shows more to either side and cuts the ground close to you.
Cost:        one simulation, two pictures of half the size each. 129 or 147 things to draw for 114, and 0.6 to 0.7 ms more of a frame on the processor. The shadows are drawn once.
Not:         one shared picture that zooms out: what a move does is read from behind whoever made it.
Flips if:    a laptop doesn't hold 60 with two: then the particles halve before the picture does.

### D-065 Phones as controllers: a page of their own, and a straight line to the screen            Status: decided 2026-12-31 ("with the phones just being controllers")

Question:    how does a phone join in seconds, and is it quick enough to fight with?
Decision:    each free half shows a square for the phone's camera, and five letters for whoever would rather type. It opens `pad.html`, which has no arena in it and is there at once: a stick, a place to draw the same strokes as on a phone of your own, and Jump, Catch and Great. Everything that is chosen (fighter, elements, boosts, rematch, split) is on the phone, for thumbs.
The line:    they meet through the duel's server as it stands (a room for each phone; no new upload), and then shake hands for a line of their own (WebRTC). On one Wi-Fi it doesn't leave the house. Where that can't be had, the server passes it on. The phone shows which, and how many ms.
Not:         an app to install, an account, or the fight on the phone as well.
Flips if:    the number under the name is over about 60 ms at home.

### D-066 The title has three things to press            Status: decided 2026-12-31 ("There are too many buttons on the Home Screen, this is way too confusing for players. Let's make it more neat and organized.")
Question:    eight equal buttons stood on the first screen. Which ones does somebody need before they know the game?
Evidence:    a picture from a phone: the list covered the hero, all rows looked the same, and *Privacy* lay on the last one.
Decision:    one large button (*Continue*, or *Begin Journey* the first time), and two beside each other: *Arena* and *Two Players*. The Arena is a page: *Tournament* first, with your record, then *Online Duel* and *Training*. Small, in a row under them: *Saved games* (load one, or start a new journey), *Controls*, *Privacy*. Every page has *Back* at the top.
Costs:       one more tap to a tournament, a duel or training. Two fewer to a new journey when a slot is free: it takes the free one, and asks which to replace only when all three are full.
Reading:     19 px on the buttons, 16 px under them, nothing smaller; the controls page has a dark ground behind it.
Flips if:    most visits go to the tournament: then it, and not the Arena, is the button.

### D-067 The phone as a controller: two buttons, both ways up, and catching by resting            Status: decided 2026-12-31 ("switch the great move and the jump button", "for vertical, keep the joystick in bottom left and swipe controls in bottom right with the jump and great moves still in the same area", "Not sure why catch has a button at all.")
Question:    what stands where on the phone, and does taking their shot (D-045) need a button?
What it did: *Catch* took something of theirs out of the air while it was held, led it with the finger, and sent it back when let go. It worked only with something in the air within reach, and nothing said so but the button lighting up.
Options:     drop it from phones (they would lose a defence that controllers keep) · catch on a tap (a tap is fire) · **a thumb that rests**, which is how it works in the arena on your own phone.
Decision:    no button. With something of theirs close by, the drawing area lights up and says *Hold still to catch their shot*. A thumb at rest for 0.17 s takes it (`PHONE.still`), dragging leads it, lifting throws it. A quick stroke or tap is what it always was. Resting with nothing near is still the special move, and if the shot was gone by the time the screen heard, the rest turns into that. Controllers keep LT, the keyboard Shift.
Places:      lying down: *Great* over *Jump*, right of the strokes. Upright: the stick bottom left, strokes bottom right, *Great* and *Jump* side by side right on top of the strokes, and the list of moves in the free space above, where no thumb covers it.
Flips if:    somebody holds still for a special move and is annoyed to catch instead.

### D-068 Battle: eight at once, nobody is out, and you score the number over their head            Status: decided 2027-01-01 ("up to 8 people can battle at the same time. Make a larger arena for this battle. Make it so people want to keep fighting other people as well."); built, unplayed by people
Question:    what makes eight people want another round against each other, without coins or a pass?
Options:     last one standing (seven of eight wait, and the first one out waits longest) · teams (somebody has to choose them) · **everybody for themselves, back in three seconds, a score**.
Decision:    three minutes. The number over somebody is 1, and 1 more for each they have brought down since they last fell (5 at most), 1 more if they won the last round, and 1 more for you alone if they got you last. Double in the last half minute, when the ring closes from 41 m to 13 m. Whoever took 30% of somebody's bar has 1 for helping.
Why again:   whoever leads is worth the most, so everybody turns on them. Whoever got you wears a gold number. Whoever came last says what is different in the next round (one of three twists). The result says who got whom, and the count between you and each of them is kept. One touch and the next round is on.
Also:        bringing somebody down gives back a quarter of a bar; a spring opens somewhere else every 32 s, and mends whoever stands in it.
Who runs it: each phone decides what hits its own player; the computer's fighters are shared out among the phones; the referee (`src/net/Fray.js`, the same file on the server) counts. Somebody who comes late takes the place of one of the computer's, in the middle of a round too.
Ground:      a laid floor of 40 m in a bowl of stone, twelve gates, six lone stones that can be brought down.
My picks:    each on their own phone or computer, and the computer in the empty places. Not confirmed.
Flips if:    people stop after one round, or the same one wins every time.

### D-069 Movesets: as many as you like, by name, in two touches, and in sight before every fight            Status: decided 2027-01-01 ("make it easier to make and save my own movesets. Should be able to use the movesets in online play as well."); built, unplayed
Question:    a set of your own took twenty boxes, three screens deep, in three sets called 1, 2 and 3. Nobody could tell it had been saved, or that it counts online.
Decision:    title → Arena → *My Movesets*. Five strokes, one touch for the stroke and one for its move, and it does that however you stand. *Fine tune* is the old table, a move for each way to stand. *New*, and then *Up close*, *From afar*, *Hard to hit* or *Surprise me*, is a whole set in two touches. Each has a name you can change. It is saved as you go, and says so. *Try it*: on three who never hit back.
Online:      the same row of sets in the online duel's lobby, the tournament, and the battle, also between rounds. What crosses is each move by its name, as before. The set's name never leaves the phone.
Costs:       a stroke that does one thing however you stand gives up the guard it had for backing off. *Fine tune* gives it back.
Not:         sets in Two Players on one screen: the fighters there are chosen with the controller.
Flips if:    somebody makes a set and then can't say what a stroke of it does.

### D-060 The iPhone app: the same game, in an app that keeps its saves            Status: decided 2026-12-28 ("Build it")

Question:    what does the game need to be an app, beyond a wrapper?
Decision:    Capacitor 8, as configured since D-001, with the whole game inside. Three things a web page doesn't need: a second copy of every save in the phone's own store (iOS may empty localStorage), a way on when the graphics are taken or errors storm, and friends' links that lead to the website.
Also:        iPhone only for now, any way round, no status bar, and the edges' gestures wait for a second swipe, since thumbs start there. App ID `com.clawengineering.elemental`, after CLAWGames'.
Not:         Capacitor 9 (the project is on 8, and the haptics plugin with it). No analytics and no crash reports sent: what went wrong stays on the phone.
Flips if:    the frame rate in the app is worse than in Safari on the same phone.
