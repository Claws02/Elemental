# ELEMENTAL master checklist

The brief's first development checklist (§74), adapted to the web stack. **One unchecked task at a time**, in order. A task is checked only when it has been tested; the note says how.

Per task (brief §73): name the subsystem → dependencies → update this list → smallest working version → test → list the files changed → say how to verify → only then the next task.

## Phase 1: technical prototype — "Can manipulating the world actually feel fun?"

- [x] **Create the project.** Web stack, not Unity (see `TECH_ARCHITECTURE.md` §1). *Repo boots in Chromium with no page errors (`qa/smoke.js`).*
- [ ] **Configure iOS/Android build targets.** `capacitor.config.json` and `scripts/build-web.js` exist and the web build runs; the native projects (`npx cap add ios|android`) are not generated yet, and the app ID `com.claws.elemental` is a placeholder to confirm.
- [x] **Configure the input system.** Pointer Events: touch, mouse and pen through one path; WASD at a desk. *Smoke: W moves the hero.*
- [x] **Create the folder architecture.** `TECH_ARCHITECTURE.md` §3.
- [x] **Create the Git repository.** `Claws02/Elemental`.
- [x] **Engine upgrade: three.js r128 → r186, cannon.js → cannon-es.** Pulled forward from Phase 2 while the codebase is small (`TECH_ARCHITECTURE.md` §9). *Smoke passes; model sheet matches the r128 screenshots.*
- [x] **Create the bootstrap.** `index.html` + `src/main.js`, fixed frame order, no GameManager.
- [x] **Basic third-person controller.** Camera-relative movement, acceleration, facing. *Smoke.*
- [x] **Camera.** Orbit, pinch/wheel zoom, clip avoidance against walls, frames the held rock. *Screenshots; clip avoidance checked by eye only.*
- [x] **Mobile movement controls.** Floating stick in the bottom-left quarter of the screen, so the top left stays grabbable (changed after the first phone test). *Played on a phone: 30–60 fps; grab and flick feel good.*
- [x] **One test environment.** The ruined courtyard (`scenes/courtyard.json`).
- [x] **Grabbable rock.** Ten of them, 0.35–0.85 m. *Smoke.*
- [x] **Physics grab.** Spring-held, follows the finger across a camera-facing plane, limited to reach. Fat-finger assist. *Smoke: press grabs, rock lifts.*
- [x] **Physics throw.** Flick direction on screen → world direction; flick speed → 15–36 m/s. Slow release drops. *Smoke: flick throws at 26.6 m/s; slow release does not throw.*
- [x] **Earth interaction.** Sense (amber highlight in range), grab, hold, throw, tether motes, hero reaches and throws. *Smoke + screenshots.*
- [x] **Destructible wall.** 18-panel timber barricade: damage, splash, support flood-fill, Intact → Damaged → Critical → Collapsed, cause attribution, debris budget. *Smoke: thrown rocks break it and the events blame the player; debris stays ≤ 40.*
- [x] **Context controls.** No element selector: the material and the gesture choose the element; hold times per material (`CONTEXT_CONTROLS.md`). *Smoke: drag on timber doesn't ignite, hold does; a rock still grabs instantly.*
- [x] **Fire interaction.** Two braziers; pull a fireball from coals or anything burning (it goes out); ignite timber on the spot; heat a held rock (a hot rock ignites wood); fire spreads and climbs, burns through, and the barricade ends **Burned**, blamed on the player. Pooled flame and smoke particles. *Smoke: 15 fire checks; screenshots. Phone: hold times feel right; spread slowed at the start (builds over 5 s) so it can be stopped early but runs away if ignored.*
- [x] **Barricade rebuilds 60 s after the last damage** (testing aid, the barricade's `regenAfter` in `scenes/courtyard.json`). *Smoke: rebuilds whole, in place, static.*
- [x] **Water interaction.** Two basins. Touch the water and a stream comes (unlimited; lands up to 8 m from the basin, falls short beyond). Yank the finger away fast, or flick, and it tears free into an orb (one splash, throwable). Puts fire out, soaks timber (won't catch for 20 s), cools hot stone in steam, pushes rocks and debris, wears planks through, all blamed on the player. *Smoke: 11 water checks; screenshots. Phone: the stream feels distinct from dragging a rock; break-off changed from 8 m to a fast yank at the player's request.*
- [x] **Air interaction.** From the hero: drag for wind, flick for a gust. Pushes things, deflects projectiles, blows out young flames, fans established ones downwind. *Phone: dousing young flames works well; it was far too strong (the barricade fell to 3 gusts) and carrying loose planks stole Fire's touch.* Now: gusts do at most 12 damage (finish off nearly-broken planks only), pushes halved, Air carries nothing, and a touch squarely on a thing beats the hero's touch area.
- [x] **Test obstacles** (testing aid). A dry hay field (catches in 0.25 s, burns fast), a crate stack, three training dummies, and two oil barrels by the barricade that burst 2.5 s after catching, lighting and damaging what's near. All reset 60 s after the last disturbance, like the barricade.
- [x] **Elemental interaction framework.** *Done through "Element tuning as data" below; two tunings are still in code (`ASSIST`, `YANK_PX`; `AUDIT_2026-12.md` B6).* Materials as data, one interactable registry, shared holding (`Channel`) and the Intent state machine exist. With all four elements in, move each element's tuning (`EARTH`, `FIRE`, `WATER`, `AIR`: force, range, reach, rates) into `src/data/elements.js` so they're data, not code, and check the three systems share what they should.
- [x] **Destruction state (in memory).** States, piece IDs, events. Persistence is the next item.
- [x] **Save/load prototype.** Versioned JSON; the barricade reloads broken. *Superseded by Save slots and World memory below.*
- [ ] **Phase 1 review on a real phone.** *First pass 2026-09-29 (r128 build): 30–60 fps, grab and flick feel good for Earth; the move zone was too big (fixed).* Still to check: the r186 build's frame rate against those numbers, what drops it to 30, and thermal after 10 minutes.

## Story: the first scenes

- [x] **Progression.** Element states (locked / wild / trained), Power and Control per element, saved on the device (`PROGRESSION.md`). *Lesson test.*
- [x] **Wild Fire.** Quick to catch, sparks, can't be taken back, unstable fireballs, Power without Control; Cael notices. *Lesson test.*
- [x] **Lesson I: The Quiet Element.** Cael (placeholder model), subtitles, objectives, pressure plates, counterweight barricade; quiet and loud outcomes; end card; title screen with Begin and Sandbox. *Lesson test: 24 checks; screenshots. Played once: lines read well; changed after it: the wobble became a slow, small sway, untrained Fire can't heat a held stone, the story opens on Cael, three stones (two too heavy, Cael says so) until the first plate, and every plate is raised to eye level.*
- [x] **The Veyra prologue** (`scenes/veyra.json`). A name and a look, then harvest eve in Veyra: Bram at the forge (a first choice), the square, the standing stone at dusk. The Emberwing flock comes; the stone cracks and Fire, Earth and Water answer, all wild. The villagers make a bucket brigade or hide; you save what you can, or don't. Cael puts the fire out. What burned, Bram's barn, and who the village blames all come from what you did; a last choice; the prophecy; on to Lesson I with Fire still wild, Earth his to teach, Water and Air dormant until their lessons. Burned houses stay burned. *Prologue test: 9 checks, a careful night and a reckless one.*

## Tools: scenes and the editor

- [x] **Scenes as data.** Every place is a JSON file in `scenes/` (`SCENES.md`): objects, puzzle wires, and a story script of steps, lines, reactions and an end card. The courtyard and Lesson I were converted from code. *Smoke and lesson tests pass unchanged on the scene files (boot view: 195 draw calls, as before); `npm run scenes` validates every file.*
- [x] **Building kit.** Walls (stone, half-timbered, plaster; door, window, two windows, arch), floors, roofs (thatch, slate, shingle), stairs, fences, posts, and five prefab buildings; trees, market stalls, a portcullis gate, ground patches, characters. *`scenes/village.json`; screenshots.*
- [x] **Elemental-Editor** ([Claws02/Elemental-Editor](https://github.com/Claws02/Elemental-Editor)): place and edit everything on an iPad, wire puzzles, write story steps, play the scene in the editor, save for Claude. *Editor test: 25 checks on the built page (touch drag, turn, inspector, undo, rename, wires, story, break apart, Play/Stop, save, reload, phone width); a scene saved from it validates and plays here. Not yet used on a real iPad.*
- [ ] **Pull a scene from the editor** ← next: build the first town, Save for Claude, and Claude brings it into `scenes/`.

## The full game: core systems (docs/ROADMAP.md, phase 1)

- [x] **Element tuning as data** (`src/data/elements.js`).
- [x] **Save slots.** Three slots, a working session committed at checkpoints, a backup per slot, recovery from a damaged save, migration of the old save. Title: Continue, New game, Load. *Unit + core tests.*
- [x] **Health, death, checkpoints.** Fire, blasts, falls and your own wild fireball hurt; healing after 3.5 s; the screen's edges redden (a health bar was added later; D-010 names it as an exception); death goes back to the last checkpoint and forgets what happened since. *Core test.*
- [x] **World memory.** Persistent scenes keep barricades fallen, props burned, stones revealed, gates open; `showWhen` variants by flag or state. *Core test: a broken barricade stays broken after Continue.*
- [x] **Consequence ledger and standing.** Harm, care, excess, spared, killed, by kingdom; five standings from saviour to the cause of all this; story conditions read them. *Unit + core tests.*
- [x] **Travel.** Exits and named arrival points; a checkpoint on arrival. *Core test.*
- [x] **Creatures and combat, first three.** Creatures are physics bodies the elements already act on, with small readable minds: the Bristleback charges and stuns itself on walls and boulders, Thornhounds circle, bite, fear fire and the last one runs, Emberwings dive and set what's below alight and fall when wet. Killing and driving off go in the ledger. Species are data (`src/data/creatures.js`). *Creatures test (`scenes/arena.json`): 7 checks.*
- [x] **The prologue: the Veyra fire.** Timber houses and barns whose walls and thatch burn panel by panel (drawn as one mesh until something touches them), moods from day to night, villager roles, story choices. *Prologue test.*
- [x] **Prologue, second pass (your notes).** No powers until the stone cracks. Heading home at dusk, the flock goes for you, not the thatch; the stone cracks, all four elements answer wild, and your own roof catches. Cael offers a charm that stills what's wild: wear it, or refuse and live with surges (wild power going off on its own, hurting whoever is close, counted in the ledger), with the charm still in your pocket. *Prologue test: 12 checks; unit: 4 more.*
- [x] **Prologue, third pass (your notes).** The first fight is fair: the flock dies to any hit and hits softly, and it can't kill you before you have powers. The flame jet (touch a bird and hold) is how you fight, and how your house catches: the wild jet spills onto your roof the first time, or after 25 s if it never comes near. A health bar. Every house has a door that opens onto an empty, boarded room. *Prologue test: 14 checks; abilities: +1.*
- [x] **Elemental expansion** (ROADMAP phase 4, `ABILITIES.md`)
  - [x] Raise stone (Earth): cover, barriers, a lift. *Abilities test.*
  - [x] Ice (Water + Air): a second finger on the hero freezes the stream into an arch and locks what it lands on. *Abilities test.*
  - [x] Lava (Earth + Fire): a stone heated molten bursts into a burning pool; excess in the ledger. *Abilities test.*
  - [x] Firestorm (Fire + Air): a held fireball and a second finger on the hero blow a cone of flame. *Abilities test.*
  - [x] Mud (Earth + Water): streaming, a second finger on open ground makes mud that bogs creatures down. *Abilities test.*
  - [x] Glide (Air) and thermals (Fire + Air): a fall off anything high becomes a glide; fire below lifts it. *Abilities test.*
- [x] **Terrain and bigger places** (ROADMAP phase 5)
  - [x] Height-field terrain with painted surfaces, chunked and culled; physics, the hero, creatures, the camera and the elements all stand on it. Water bodies (wade, deep, lava that burns). *Terrain test (`scenes/testlands.json`).*
  - [x] Models: nature for every climate, region architecture (towers, bridges, docks, town walls, gatehouses, tents, chimneys, lamps, banners, statues, fountains; a hall or house set per kingdom), merged into batches per 40 m cell. *`scenes/gallery.json`.*
  - [x] Twelve creatures: nine new (Shellback, Cindermite, Mudling, Brinecoil, Gale-kite, Frostmaw, Glass-wight, Lantern Sentinel, Wellspawn), each with a weakness to find. *Bestiary test (`scenes/bestiary.json`).*
  - [x] Characters: the rulers, Kestrel, folk and guards per kingdom; patrol routes.
  - [x] Every region blocked out at 240 m: Veyra's valley, the Verdant Reach, Emberwall, Saltmere, Skyreach, the Glass Expanse, Halcyra; joined by exits both ways; Lesson I leads into the Reach. A story told to its end stays told. *World test: 7 regions, 21 roads walked, 166–291 draw calls at each start; prologue test: +1.*
  - [x] Editor: a Land tab (raise, lower, smooth, flatten, paint; size, strength; one undo per stroke), Select several (tap, box, move together, turn, delete), patrol routes as draggable points, every light. Water yields to panning. *Editor test: +12 checks.*
- [x] **Moving through the world (your notes after the first walk)**
  - [x] Bridges meet both banks (a slope where they differ), placed after the roads; Thornwick's walked end to end. *World test: every bridge's ends, two walked across.*
  - [x] Jump: a button in the bottom-right corner, a flick up on the stick, Space at a desk. The stick lives in the bottom-left corner only (⅓ × ⅖). *Movement test.*
  - [x] Climbing: walk into a ledge within reach and the hero climbs onto it; jump to reach higher. *Movement test: a 1.5 m column walked up, a 3 m one jumped and climbed.*
  - [x] Full speed on raised stone and past people (no friction from them; the hero steps round a person). *Movement test.*
  - [x] Creature tiers: each kind has a tier; a hero one tier short meets its young (fewer, half the health, 40% of the damage), further short meets none. Might is the elements known, their Power and Control, and training. *Unit + world tests.*
- [x] **Buildings that burn and break, true to material (your notes)**
  - [x] Every prefab building, wooden bridge, dock, tent, stall and fence is a structure (`world/Structure.js`): pieces of wall, roof, floor, frame. Timber, plaster, thatch, shingle and canvas burn; stone, brick, marble, slate and tile don't, and break only under heavy blows. Pieces hold each other up: burn the timber storey and the slate roof comes down onto the stone shell. *Buildings test.*
  - [x] Rulers' halls and the palace are landmarks: bringing one down costs the kingdom far more (harm 12, excess) and sets `destroyed.<id>`. Oruun ruins stay whole.
  - [x] Thornwick's bridge is timber and burns stretch by stretch; a ford downstream can be waded. *Buildings test.*
  - [x] Burning performance: every building draws as ONE mesh while it burns and breaks (`world/Skin.js`: char, glow and gone by vertex attribute); fire spread on a grid a few times a second; a shared flame budget; no shadows from debris; resolution adapts to the frame time. Burning Veyra: draw calls 520 → 210, fire's CPU 3.6 → 0.55 ms. *Buildings test: draw calls held while a cottage burns.*
- [x] **The overhaul (December 2026)**
  - [x] Models, sky, water, light and effects rebuilt; a fixed pool of lights.
  - [x] Vault, surf, slide, dash, slam, wave, cyclone, spear, steam, shatter. *Moves test.*
  - [x] Sound (all synthesised), icons, health and focus rings, the guide in the drawer, a live title. *UI test.*
  - [x] The prologue in four beats; the rockslide at the Gate; Cindrel, Skyreach, Halcyra, the Heart, the Rotunda; epilogue, credits, New Game+, free roam. *Prologue, gate, emberwall, skyreach, halcyra, glass and ending tests; the playthrough.*
  - [ ] **Acts III to V played by a person**, and tuned.
- [x] **60 fps on a phone** (`docs/PERFORMANCE.md`): cheap lighting, 1.5× start with adaptive resolution and a quality ladder, one physics body per building and parking far statics, idle systems asleep, people baked still far off, shader warm-up, a benchmark (`?bench`). *Bench headless: physics 16 → 3 ms a frame (one step 2.6 → 0.4 ms), draw calls held; buildings test: a fireball still lights the piece it hits.*
  - [ ] **Benchmark on the iPhone** ← next: open `?bench`, copy the card.
  - [ ] **Played on a device** ← next: walk the world, then edit in the editor.

## Phase 2: elemental sandbox

- [x] Air: push, pull, gust, redirect a thrown rock *(Air interaction above)*
- [x] Freezing (Water + Air → ice) *(Ice, abilities test)*
- [x] Fire spreading *(fire interaction; grid spread in buildings)*
- [ ] Water-flow approximation
- [x] Element combinations *(ice, mud, lava, firestorm; abilities test)*
- [x] Destructible structures beyond the barricade *(buildings burn and break panel by panel)*
- [ ] **Gate:** a tester spends 20 minutes experimenting unprompted. If not, stop and rethink.


## Phase 3 onward

Unchanged from the brief (`DESIGN_BRIEF.md` §57–68): mobile controls and the element wheel; the destruction system and persistent town damage; NPC memory; the first vertical slice (Veyra, awakening, Cael's introduction); the Cael system; the first region (Verdant Reach); the story system; the full world; Cael's death; the endgame.

Remaining items from the brief's §74 list, in order: small test village · NPC · NPC memory · persistent building damage · first combat encounter · first Cael prototype · first 30-minute vertical slice.

## Director pass (`DESIGN_DECISIONS.md`)

- [x] **Phase `decide`.** Decision log with 16 decided entries and 1 proposed (D-017). *PR #3.*
- [x] **Phase `audit`.** `AUDIT_2026-12.md`: the October items, every verb, the story beat by beat, a first pass at what can break, the cheap first 60 s, and a ranked top 10. *Static checks green; no browser probes or screenshots (headless Chromium couldn't be installed, and CI's browser step is red, T1).*
- [x] **Device stop 1.** Top 10 agreed as ranked (2026-12-13). `PLAYTEST_01.md` not filled in.
- [x] **Phase `feel`, first pass.** CI fixed, debug readout hidden, sound (D-018), haptics (D-019), element shapes (D-020), `FEEL.md` (a card per verb), tuning moved to `src/data/feel.js`. *PR #6. Unit and static green; browser probes on CI.*
- [ ] **Device stop 2** ← next: `playtests/PLAYTEST_02.md` (sound, shapes, `?bench` before/after, haptics if the plugin is installed).
- [ ] Rest of `feel` §3.3 (hero animation, impact juice per verb, camera, lighting and colour), then `story`, `play`, `wow`, `original`.
