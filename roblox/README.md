# ELEMENTAL for Roblox

The arena, remade for Roblox: six Wielders in a ring of standing stones, four elements, and no buttons for them. Your thumb's stroke
decides the element; how you are moving decides the move. It shares the web game's ideas and none of its code, and nothing here goes into
the web build (`scripts/build-web.js` copies only the web game's own folders).

| File | What |
|---|---|
| `Elemental.rbxlx` | **The place.** Open this. Made by `tools/build.py`: never edit it by hand |
| `src/shared/Config.luau` | Every number: moves, reactions, great moves, bots, rounds, ranks |
| `src/shared/` | `Strokes` (what a thumb drew), `Rules` (the arithmetic of a fight), `Net`, `Drive` |
| `src/server/` | `Fight` (decides every hit), `Bots`, `Body`, `Save`, `World` (hills and lake), `Main` (joining, rounds) |
| `src/client/` | `Input`, `Cam`, `Pose`, `Look` and `Fx` (what you see), `Sound`, `Hud`, `Coach` (the first minute), `Main` |
| `docs/PLAN.md` | What this first version is, why, and what comes next |
| `docs/LIMITS.md` | What can't move from the web to Roblox, the proof, and what is done instead |

## Play it in StudioR

1. Download `Elemental.rbxlx`.
2. In StudioR, open the project menu, press **Open a file** and pick it.
3. Press **Play**. The first minute teaches you at the old stone; **Skip** goes straight to the ring.

## Save it to your private place

In StudioR press **Publish**, choose the experience and place, then **Save to Roblox, not live**. That replaces what the place holds now;
the older version stays in the place's version history on Roblox. Then **Check it in the real engine**. *Publish now* is what lets players in: not yet.

## Controls

| | Phone | Mouse and keys | Controller |
|---|---|---|---|
| Walk, jump | left thumb, Jump | WASD, Space | left stick, A |
| Fire | tap on the right | click | R2 |
| Earth | swipe up | drag up, or R | right stick up |
| Water | swipe across | drag across, or Q and E | right stick across |
| Air | draw a circle | drag a circle, or F | right stick round |
| From above, with your last element | swipe down | drag down, or C | right stick down |
| Lead what you threw | keep the thumb down and drag | keep the button down and drag | hold the stick over |
| Great move | hold the glowing sign, drag, let go | hold G, move the mouse, let go | hold L2, right stick |
| Face somebody else | 🎯 | T | R1 |

Standing still, moving at them and moving back give three different moves for each stroke. **≡** lists them all.

## Build and test

No packages of its own. Python 3 builds it; Node 22.18 or newer and a clone of [StudioR](https://github.com/Claws02/StudioR) test it, on
Roblox's own Luau. The clone goes beside this repository, or `STUDIOR=` says where.

```bash
python3 roblox/tools/build.py             # src and tools/arena.py -> Elemental.rbxlx (--check: is it up to date?)
cd roblox/tests; alias t='node --experimental-transform-types --disable-warning=ExperimentalWarning'
t check.mjs        # every class and property is Roblox's, every script passes its strict type checker, StudioR loses nothing sending it
t strokes.mjs      # strokes are read as the web game reads them
t moves.mjs        # every move, reaction, wall and great move, and what nobody can do
t player.mjs       # one person's first two minutes, by thumb, to the end of a round and back another day
t match.mjs 40     # bots fight; any error or warning fails it
t balance.mjs 2    # how long a life lasts and what each move is worth, for choosing numbers
```

By default bodies move on a flat stand-in for physics, so nothing needs installing. With StudioR's packages installed
(`npm ci` in its clone), `PHYSICS=rapier` in front of any of these uses its real physics. Run both before a release.
