# Plan: ELEMENTAL on Roblox

Written 2026-12-27. Numbers live in `../src/shared/Config.luau`; this says why.

## What makes ELEMENTAL good, and what makes a Roblox game good

| ELEMENTAL | Roblox |
|---|---|
| Your hand is the element: tap fire, up earth, across water, round air | Most players are on phones, and most combat games there are a row of buttons. This one isn't |
| Elements do things to each other: water then wind freezes | Something to discover and to show a friend |
| Your own wall, and then another element through it | |
| Great moves as big as the arena, led by the thumb | The moment worth filming |
| A long story, played alone | People come to play *with* people, in short rounds, and leave within a minute if nothing happens |

Roblox's own guide to being recommended counts a first visit under 60 seconds against a game, and counts days played, time played and days played
with friends for it. So the first version is the arena and not the story: playing within seconds, never waiting for others, and a reason to come back.

## The first version (built)

- **A free-for-all ring for six**, bots in the empty places, 3 minutes or 10 knock-outs. A server with one person in it is still a fight.
- **Sixteen moves** from five strokes: four elements by three ways of moving, and four from above. Slow strokes are harder, flicks are quicker.
- **Six reactions**, each with a finish; **four wall moves**; **four great moves**, led by the thumb.
- **A first minute** at the old stone, one stroke at a time, with Skip. It is taught once.
- **Ranks** for what you did. Nothing you earn makes you stronger, so a new player is never outgunned.
- **The server decides** every hit, every breath and every reward. Bots match the best player's rank.

## Left for later, and why

| Left | Why | When |
|---|---|---|
| Moves in the air, the forty other moves, lightning, ice, lava, crystal | Sixteen is already a lot to learn in one evening | After people know the sixteen |
| Your own set of moves, your own look | A reason to come back, once there is something to come back to | With ranks |
| Duels and teams of two | The rules are the same; it needs places to queue | Next but one |
| The story | It is long, and for one. On Roblox its best shape is chapters for two to four | Its own project |
| Riding elements, stones that fall, holes in the ground | They change where people can stand, which everybody's device has to agree on | With server authority, below |
| Its own sounds | Rendering them from the web game is ready to do; uploading to your account needs your yes | Next |

## Next, in order

1. **Play it on a phone** and answer `../../docs/playtests/PLAYTEST_19.md`. Everything about feel is a guess until then.
2. **Its own sounds** (needs your yes to upload).
3. **Its own place** on Roblox, and a name nobody else has. *Elemental Battlegrounds* is a well-known Roblox game, and *Elemental* is a film.
4. **Duels**, and a leaderboard of the week.
5. **Server authority.** Roblox has a newer way of running a game in which the server also decides where bodies are, with each device guessing
   ahead. It would stop players cheating their position, which today they can. StudioR can't play-test it yet, so not first.
6. Then, on your word: making it live, and later anything sold. Looks only, never strength.
