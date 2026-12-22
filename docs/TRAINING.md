# The Training Arena

A separate place to try new controls and moves before the game takes them. **Title → Training Arena**, or `?scene=training`. Nothing in it changes any other scene: `main.js` loads `src/training/` for this scene only. Nothing is saved but the setup and the results.

## How to fight there

| Do | What happens |
|---|---|
| Tap an enemy, or press the crosshair (above Jump) | Locked on: the camera keeps them ahead |
| Crosshair again · hold it · tap another enemy | The next one · let go · that one |
| Right thumb, anywhere: **tap / swipe up / swipe sideways / circle** | Fire / Earth / Water / Air |
| Keep the thumb down after any of them | That element kept up: jet, stone after stone, stream, cyclone |
| One element on a target, then another within a few seconds | They combine (six ways) |
| Not locked on | The game's own controls, unchanged |

Swiping up on the left thumb jumps as well, so the right one stays free.

## What is on trial (the **Setup** button)

**Does moving change the move?** The question this place was built for.

- **Yes:** standing or strafing, toward them, back, and in the air each give a different move. Strafing never changes it, so a sideways dodge doesn't.
- **No:** the left thumb only moves. The same motion again gives the next move of its string (three), and a swipe down guards. A rush goes the way you are already dodging.

Rounds won, attacks landed and damage taken are kept for each way, side by side.

**All elements, or one.** With one, the motion picks the move: sixteen for each element. For training and later fights between players, not for the story.

**Against:** practice partners who never hit back, birds, a duel, three on one, last one standing, beasts, a golem. Three levels of skill, their element, and whether you can be hurt.

## What to decide by playing

1. Yes or No, above. Play five rounds of Duel each way, then look at the results and at which felt right.
2. Is the motion → element pairing remembered without looking at the list?
3. Does the lock's camera help, or fight you?
4. Is one element rich enough for a whole fight?
5. Which moves never get used?

What is agreed goes into the game through a new entry in `DESIGN_DECISIONS.md` (D-025 is this trial).

## Where things are

| File | What |
|---|---|
| `src/data/training.js` | every number: 64 moves, holds, combinations, opponents, skill, camera |
| `src/training/Motions.js` | reads the thumb and the stick (pure, unit-tested) |
| `src/training/Moves.js` | does a move, for any fighter against any other |
| `src/training/Fighters.js` | the hero, creatures and computer Wielders behind one interface; how a bot thinks |
| `src/training/Training.js` | the lock, the input, rounds, results |
| `src/training/Panel.js` | the setup, health over heads, the list, the trail |
| `scripts/scenes/training.mjs` | the place: a 48 m ring, a pond, a stone yard, things to break, ruins to climb |
| `qa/training.js` | the probe (`node qa/training.js 5 9` runs only those checks) |

The game's side is four small hooks: `lab` in `Game.js`, `Creatures.spawn`, `Vitals.soften`, and the scene's name in `main.js`.

## Not in it yet

- **Water runs out nowhere.** D-023's drawn-and-carried water isn't in this trial: all four elements come from your hands.
- **Player against player, and battle royale.** Moves already take any caster and any target, and last one standing plays the format against bots, but there is no networking.
- Sixteen moves for a creature: beasts and birds keep their own attacks.
