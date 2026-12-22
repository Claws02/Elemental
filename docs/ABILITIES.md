# Abilities and combinations (phase 4)

The elements beyond their basics. The rule from `CONTEXT_CONTROLS.md` holds: no buttons and no cooldowns. What the finger is on and what the finger does decide what happens.

**The grammar of combinations:** the second finger names the second element's source. The hero is Air (the Conduit's own breath), and open ground is Earth. With one finger already on water or fire:

- stream, then the hero: **ice**
- stream, then the ground: **mud**
- fireball, then the hero: **firestorm**

Lava is the exception. It is Fire held on Earth's stone for longer.

**Learning.** Each ability needs its elements usable: known, and not stilled by Cael's charm. In the story it also has to be learned, which the script does with `setFlag learned.<ability> = true` (for example from a lesson). The sandbox knows every ability. The list is `ABILITIES` in `src/data/growth.js`, and `Progression.can(ability)` is the check.

| Ability | Elements | Gesture | Does |
|---|---|---|---|
| Raise stone | Earth | Touch **open ground** within 9 m and hold still for 0.8 s | A column of stone rises there and keeps rising while you hold, up to 1.6 m (Earth Power 0) or 3.2 m (Power 1). Standing on the spot lifts you. At most three stand at once; each sinks back after 25 s. |
| Pull stone | Earth | Touch **open ground** within 9 m and hold still for 0.45 s | A stone tears up out of the ground into your hand; flick to throw it. It crumbles 5 s after it's thrown (25 s if left lying). At most four about at once. Keep holding still a further second and it sinks back as a **column** rises instead (Raise stone). Learned in Thornwick's yard. |
| Catch | Earth | Touch a stone **thrown at you** while it's in the air | It's yours: it stops in your hand, harmless, and can be thrown back. No slow motion: it's a matter of reflexes (a generous 90 px touch target). |

| Ice | Water + Air | While a stream runs (one finger on it), **touch the hero with a second finger** | The whole arc freezes into a solid ice arch, which is a barrier. Where it was landing, creatures are locked in ice for 5 s (a flyer drops, and a hard hit does 2.5× damage) and fires go out. It melts after 20 s, six times faster beside fire, and a hard-thrown rock breaks a segment. |
| Lava | Earth + Fire | Hold a stone still in the grip: Fire heats it, then past glowing it goes **molten**. Throw it | It bursts where it hits into a 2.2 m pool. For 10 s everything that burns there catches, creatures and you burn, and timber wears through. Then it crusts over and the scorch stays. A stream quenches it five times faster. Every pool is **excess** in the ledger. |
| Firestorm | Fire + Air | Holding a fireball (one finger on it), **touch the hero with a second finger** | The fireball tears open into a 10 m cone of flame from the hero toward where it was held. Everything that burns in the cone catches, fires in it flare, creatures in it burn and are thrown back, and loose things are pushed. Lighting four or more things at once is excess. |
| Mud | Earth + Water | While a stream runs, **touch open ground with a second finger** | The ground where the water lands turns to mud (2.4 m across). Creatures, and you, wade at a third of your speed, so a charge bogs down. Low fires in it go out. It dries after 25 s. The stream keeps running. |
| Glide | Air | No gesture: step off anything high (a raised column, a wall) | Air holds the fall. You sink at most 1.6 m/s and move a third faster than on foot, steering with the stick, until you're near the ground. |
| Thermals | Fire + Air | Glide over a fire | The heat rises and carries you up (up to 3.5 m/s). Burn a haystack under a wall and ride over it. |

Tuning lives in `src/data/elements.js` (`EARTH.raise`, `EARTH.pull`, `EARTH.catch`, `ICE`, `LAVA`, `FIRESTORM`, `MUD`, `GLIDE`). The code is in `src/elements/` (`Earthworks.js`, `Ice.js`, `Lava.js`, `Firestorm.js`, `Mud.js`, `Glide.js`), and the gestures are Intent's states.

## Moves and combos (`elements/Mobility.js`, `elements/Combos.js`; test: `qa/moves.js`)

Same grammar, no buttons. The drawer's guide (`ui/Guide.js`) says each of these to the player, and `howTo(id)` is the line shown when the story teaches one (action `learn`).

| Ability | Elements | Gesture | Learned |
|---|---|---|---|
| Earth Surf | Earth, Control 3 | Running, hold the ground at your feet | the Watchstone |
| Tectonic Slam | Earth, Control 4 | In the air, hold the ground | the Watchstone |
| Tide-Slide | Water | Move over water with a stream in hand | the Cistern |
| Tidal Wave | Water, Control 4 | Two fingers on the water, swept together | Saltmere |
| Flame Dash | Fire | Fire in hand, swipe quickly from your feet | the Cold Forge |
| Steam Veil | Water on heat | Water on fire or lava: blinds what stands in it | Cindrel |
| Air Vault | Air | Jump again in the air | Skyreach |
| Cyclone Pull | Air | Draw a circle round yourself; let go to throw them back | Skyreach |
| Frost Spear | Water + Air | Holding an orb, touch yourself with a second finger; flick | Skyreach |

Ice shatters what it holds when a stone hits it. A column raised under you launches you if you jump as it rises. A thrown stone caught comes back harder.

## Raise stone

- **Cover and barriers:** a charge or a bite stops against a column, and several make a wall across a lane.
- **Climbing:** there is no jump, so stone is how the Conduit climbs. Stand where it will rise.
- **Not through things:** stone won't rise through a wall, a house or another column. Loose things on the spot (rocks, crates, creatures, you) ride up with it.
- **The ladder:** with Pull stone learned, the hold on open ground pulls a stone first (0.45 s); held still a further second, the stone goes back and the column rises. Without Pull, the column rises at 0.8 s as before. Both are learned in Thornwick's yard, before the Stonebound.
- **Gesture conflicts:** a drag across the ground is still the camera. Ground right at the hero's feet belongs to Air, whose touch area is the hero.

*Test: `qa/abilities.js`.*

## Ice

- **Why a second finger:** holding still while streaming is already how you douse a fire, because a burning plank needs 0.8 s of steady water. If holding still also froze, every fire fight would end in ice. Instead the Conduit uses two elements at once: Water from the basin with one hand, Air from themselves with the other.
- **Bridges:** ice bridges need gaps and rivers to cross. They come with terrain in phase 5, freezing where a stream lands on open water. Today's arch stands from the basin, too high to step onto.

*Test: `qa/abilities.js`.*

## Lava

- **It builds on heat:** heating a stone is the trained-Fire verb from Phase 1 (hold a held stone still). Learning lava lets the heat run past 1 up to 1.8; past 1 the stone is molten, glowing orange and shedding flame.
- **Why excess:** the brief says lava should be "one of the first abilities that makes the player realize: maybe I shouldn't be doing this everywhere." The world counts it before it counts what burns.
- **The stone is spent:** it cools to a black lump where it burst.

*Test: `qa/abilities.js`.*

## Firestorm and mud

- **Firestorm aims where the fireball is:** the cone runs from the hero toward the fireball held in front of them, so the finger that holds it also aims it.
- **Mud leaves the stream running:** unlike ice, which uses the water up, mud only needs the water to keep coming. Muddy a lane, then keep dousing.
- **Still to come:** the brief also asks mud to repair structures and make clay. That comes with building repair in the towns phase.

*Test: `qa/abilities.js`.*

## Glide and thermals

- **No button:** falling is the gesture. The raised column is the first way up, so Earth then Air is already a traversal combination: raise, ride it up, step off, glide.
- **Glide learned, thermals free:** thermals need only glide (Air); the fire can be anyone's.
- **Long frames:** a glide pays gravity's share of each frame in advance, so it sinks at its set rate even at a low frame rate.

*Test: `qa/abilities.js`.*

## Not in this phase

- **Ice bridges over gaps and water:** they need terrain, so phase 5.
- **Mud repairing buildings, and clay:** they need building repair, so the towns phase.
- **Redirecting projectiles with Air:** thrown stones are caught with Earth instead.
- **Oil and explosions:** oil barrels already burst (Phase 1).
