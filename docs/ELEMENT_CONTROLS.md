# Element controls: how each element is bent (design, 2026-12-22)

> **On hold (2026-12-22).** A different scheme is being tried first in the Training Arena: [`TRAINING.md`](TRAINING.md), D-025. This page stays as the alternative.

**Status: on paper, for approval. Nothing here is built.** §1 to §3 are the rules, §4 is every move for every element, §9 is what still needs a yes.

**Why now:** the note from the phone was "the birds are impossible to beat with water".

**Already decided (2026-12-22):**
1. An attack is a **drag from its source to the enemy**.
2. Water is **drawn, then carried**.
3. Streams, jets and wind follow the **Aim setting** (Off / Assist / Lock).
4. The whole design is agreed on paper before any of it is built.

## 1. What's wrong today

Measured in the Cistern's flock fight, with a script's finger held exactly on the nearest bird for 40 s, at Water level 1:

| | |
|---|---|
| Water close enough to touch the bird | 3 of 438 samples (under 1%) |
| Typical miss | 6.7 m |
| Damage to four birds, 80 HP in all | under 1 |
| Bird on screen at all, with the camera turned to face it | 315 of 438 samples (72%) |

| Cause | Where |
|---|---|
| The stream aims at walls, props and ground, never at creatures: it goes through the bird to what's behind it | `WaterSystem.aimStream` |
| It reaches 8 m from the **pool**, not from you; the birds were typically 12 m from it | `WATER.reach` |
| Touching a creature is always Fire's jet, once you have Fire | `Intent.press` |
| Birds fly at 5 to 7.5 m. In landscape that's the top edge of the screen, and a bird there is about 30 px wide | camera |
| The probe never fought: it removes the flock with `react('water', 999)` | `qa/cistern.js` |

Fire is the only element with a real way to attack something that moves. That's the gap this design closes for all four.

## 2. The rule

> **Start on the element. End on the target. How you move says what it does.**

### Where each element starts

| Element | Its source | Runs out? |
|---|---|---|
| **Air** | You: touch your hero | Never |
| **Earth** | A loose stone, or open ground held for 0.45 s (a stone comes up) | Never, but each stone is one throw |
| **Water** | Open water, a basin, a barrel; then the water you carry | Yes, away from water |
| **Fire** | Coals or anything burning; or, with nothing else in hand, the small flame of your own | Your own flame is weaker than fire you took |

### What you carry

- **One thing at a time:** water, a flame or a stone. Taking up another lets the first go (water splashes down, a stone drops). So it's never an element menu (D-003).
- **It waits beside you** where you let go of it, 90 to 190 px from your hero, and moves with you (D-007). Leave it wherever your thumb likes to rest. The first time, it's on the right.
- **Your thumb is free** while you carry: turn the camera, talk, jump, climb.
- **You see how much is left by its size.** No meter (D-010).

### What the finger does

| Gesture | Verb | In a word |
|---|---|---|
| Drag onto the enemy and **stay** | **Channel**: it keeps coming while you hold | pour |
| **Flick** toward the enemy | **Strike**: one hard hit | throw |
| **Hold still** on the source until the ring fills, then drag | **Shape**: it's laid down along the line you draw | build |
| Drag **through a second element**, pausing until it changes colour (0.2 s) | **Combine** | mix |
| Let go beside yourself | **Keep it** | carry |

The same five for every element. Learn them with stone, and you know them for fire.

**A tap on an enemy** marks it: the ring goes to it, and it's what Assist and Lock prefer. A drag that starts on an enemy is the camera's.

## 3. Aiming

The Aim setting in the pause menu covers everything you send, thrown or poured:

| Setting | Flick (as now) | Stay on it (new) |
|---|---|---|
| **Off** | Exactly where you flicked | Exactly under your finger; an enemy under it is hit |
| **Assist** (default) | Bends within 10° | Catches an enemy within 70 px of your finger; lets go when you're 110 px away |
| **Lock** | The ringed target, within 40° | Goes to the ringed target and stays on it until you lift, or drag onto another |

- **Reach is measured from you**, never from the pool.
- **Past its reach** it visibly thins and the ring turns hollow: you can see you need to get closer.
- **The camera helps:** in a fight with something overhead, it eases up and back so the enemy sits in the upper third, not at the edge. Your own camera drag always wins.
- **Your thumb hides the target,** so the ring is drawn wider than a thumb, with a line from the source to it.

## 4. The elements

**Now** = in the game and kept. **Changes** = in the game, reworked. **New** = to be built. "Lv" is the Control level it waits on (D-011).

### Water: flows, soaks, holds
*Best at:* bringing down flyers, putting out fire, controlling space. *Weak at:* raw damage. *Costs:* you have to find it.

| Move | How | What it does | Lv | |
|---|---|---|---|---|
| **Draw** | Touch water, let go beside you | A ribbon of it winds round you: 3 portions, 6 at full Power. Beside open water it never runs out | 1 | New |
| **Stream** | Drag onto it and stay | Pours from you, 14 m (20 at full Power). Soaks and pushes. About 1.5 s a portion | 1 | Changes |
| **Whip** | Flick, quick and short | A lash across everything in a 3 m arc: staggers, knocks small things down. 1 portion | 2 | New |
| **Orb** | Flick, long | As now: bursts where it hits, soaks 2 m round it. 1 portion | 3 | Changes (no yank) |
| **Ice wall** | Hold still, then draw a line on the ground | See Combinations: needs Air | | |
| **Shield** | Hold still, then circle yourself | A turning ring of water for 4 s: stops fire and small stones, soaks what touches you. 2 portions | 5 | New |
| **Tidal wave** | Beside open water: hold still, then swipe wide | As now, with one finger | 4 | Changes |
| **Tide-slide** | Run over water with it in hand | As now | | Now |
| **Douse, soak, drive a wheel** | Stream on it | As now | 1 | Now |

### Earth: weight, cover, patience
*Best at:* single heavy hits, armour, cover. *Weak at:* speed, things in the air. *Costs:* time to lift.

| Move | How | What it does | Lv | |
|---|---|---|---|---|
| **Lift and carry** | Touch a stone; let go beside you to keep it | It hangs by your side, hands free | 1 | Changes (today letting go drops it) |
| **Throw** | Flick | As now | 1 | Now |
| **Set down** | Let go slowly, over the ground or a plate | As now | 1 | Now |
| **Pull** | Hold open ground 0.45 s | As now | 3 | Now |
| **Barrage** | Drag the stone onto it and stay | It goes, and another tears up and follows every 0.6 s while you hold. Lighter hits than a throw | 4 | New |
| **Column** | Keep holding the ground 1 s more | As now; tilt it by dragging | 4 | Now |
| **Wall** | Keep dragging from the column | Up to three columns rise along your line | 5 | Changes (the drag leans it today) |
| **Catch** | Touch a stone thrown at you | As now | 5 | Now |
| **Surf, slam** | Hold the ground at your feet running, or in the air | As now | 3, 4 | Now |

### Fire: fast, hungry, hard to stop
*Best at:* damage, packs, anything that burns. *Weak at:* wet things, control. *Costs:* what it spreads to.

| Move | How | What it does | Lv | |
|---|---|---|---|---|
| **Own flame** | Nothing else in hand | A small flame sits beside you. Always there, never carried | 1 | New |
| **Jet** | Drag the flame onto it and stay | As now, starting from the flame. Fire you took burns half as hot again for 6 s | 1 | Changes (today: touch the enemy) |
| **Fireball** | Flick | As now, smaller from your own flame | 1 | Changes |
| **Take fire** | Hold coals or something burning | As now; let go beside you to keep it | 1 | Changes |
| **Fire line** | Hold still, then draw on the ground | A line of flame for 5 s. Beasts won't cross it. It spreads to what's dry | 4 | New |
| **Ignite, heat stone** | Hold still on timber or a held stone | As now | 1 | Now |
| **Flame dash** | Swipe from your feet with flame in hand | As now | | Now |

### Air: movement, room, no weight
*Best at:* crowds, knocking flyers about, getting around. *Weak at:* damage. *Costs:* nothing, so it hurts least.

| Move | How | What it does | Lv | |
|---|---|---|---|---|
| **Wind** | Drag from yourself onto it and stay | Pins small things, slows big ones, tumbles flyers. Fans fire | 1 | Changes (aims at the enemy) |
| **Gust** | Flick from yourself | As now | 1 | Now |
| **Lift** | Hold still on yourself, then drag up through an enemy | Throws light things up, helpless for a second | 3 | New |
| **Cyclone** | Circle yourself | As now | | Now |
| **Deflect** | Gust at something thrown | As now | 5 | Now |
| **Vault, glide** | Jump again in the air; step off something high | As now | | Now |

## 5. Combinations, with one thumb

Today every combination needs a second finger. With your left thumb on the stick, that's a third touch, so you can't combine and move. Dragging **through** the second element does the same with one thumb. The two-finger way stays for anyone who likes it.

| Drag | Makes | |
|---|---|---|
| Water → **yourself** → enemy | **Frost**: stay on it and it freezes; flick and it's the spear | Changes |
| Water → **yourself** → a line on the ground | **Ice wall**; over water, a bridge you can walk | Changes, the bridge is new |
| Water → **open ground**, held | **Mud** where it lands | Changes |
| Water → **fire or lava** | **Steam** | Now |
| Flame → **yourself** → enemy | **Firestorm** | Changes |
| Stone → **fire** (or held still) → enemy | **Hot stone**, then **lava** | Changes |
| Stone → **water** → enemy | **Mud ball**: slows what it hits | New |

**By accident?** What you carry sits next to your hero, so a drag can cross them. It only changes after a 0.2 s pause on them, with the colour turning as it does. Keep moving and nothing changes.

## 6. The bird fight, as it should go

1. **Draw** from the pool. The ribbon winds round you.
2. The birds circle; the camera eases up. **Drag from the water to a bird and stay.**
3. After **0.4 s** of water its wings are soaked and it **falls**.
4. It flaps on the ground for **4 s**, taking double damage. A second pour, a stone or the whip ends it.
5. Leave it and it shakes dry and climbs again. (Today it flees after a splash, so the fight ends without being won.)
6. Out of water? Back to the pool, watching for dives.

**Target:** a first-time player at Water level 1 wins in 30 to 60 s.

**Every kind of enemy should fall to every element, by a different road:**

| | Water | Earth | Fire | Air |
|---|---|---|---|---|
| **Emberwing** (flyer) | Soak: it falls | A direct hit kills | Immune | Tumbles it for a second |
| **Gale-kite** (high flyer) | Heavy wings: it sinks to where you can reach it | Brings it down | Hurts it | Brings it down |
| **Thornhound** (pack) | Whip the ring of them back | Wall, then throw | They fear it | Cyclone |
| **Bristleback** (charger) | Mud or ice in its path | Column: it stuns itself | Fire line turns it | Too heavy; sidestep |

Emberwings stay immune to Fire, except the prologue's flock, which dies to any hit (`fragile`). The Cistern is where a player learns that one element isn't enough, so Cael should say it there.

## 7. What this disturbs

| Thing | What happens |
|---|---|
| **Prologue** ("Touch a bird and hold: fire from your hands") | Retaught as "drag the flame to a bird". The wild flame appears in your hand when the stone cracks |
| **Lesson II** (the Cistern) | Teaches draw, stream, then the flock. The drill's three hay fires stay |
| **The yank** (D-004) | Goes. A flick from the water you carry replaces it |
| **Air's touch area** | From 60 px to 44 px round your hero, so what you carry can sit beside it |
| **Letting go of a stone** | Beside you keeps it, over the ground drops it. The plates in the yard still need a slow set-down |
| **Decisions** | D-022, D-023 and D-024 (proposed) change parts of D-004, D-005 and D-008 |
| **Editor** | No change to the scene format |

## 8. Building it

Each step ends with a build to play on the phone. Nothing starts until this page is agreed.

| Step | What | Proof |
|---|---|---|
| 1 | Carrying, sources, Aim setting for poured things, camera for flyers, **all of Water**, the Cistern fight | `qa/water.js`: a scripted **finger** beats the flock at level 1, on Assist, and on Off with a steady finger |
| 2 | Fire on the same pattern, and the prologue retaught | The prologue probe, by touch only |
| 3 | Earth: carry, barrage, wall | `qa/yard.js` and a hound fight by touch |
| 4 | Air: wind on a target, lift | A kite fight by touch |
| 5 | One-thumb combinations | Each one made with a single pointer while the stick is held |

**A new rule for the probes:** a fight is won with touches, never by calling `react()`.

**The main risks**
- **Every attack starts near the middle of the screen.** That's a reach for a right thumb in landscape. Letting you leave the element where your thumb rests is the answer; only the phone can say if it's enough. If it isn't, the fallback is "touch an enemy to use what you carry".
- **Drag, then stay, is slower than touching the enemy** as the jet does now. Fire may feel worse before it feels better.
- **Five gestures on four elements is a lot.** Levels hand them out one at a time.

## 9. Needs a yes

1. **Fire always has a small flame of its own** when your hands are empty. Otherwise Fire can't be used away from something burning.
2. **One thing carried at a time.** Carrying all four at once would be an element menu.
3. **Combining by dragging through** the second element, with the two-finger way kept.
4. **Touching an enemy directly no longer attacks:** a tap marks it. This follows from "drag from source to enemy", and it changes how the prologue is taught.
