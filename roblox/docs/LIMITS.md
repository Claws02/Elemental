# What can't move over, the proof, and what is done instead

Checked 2026-12-27 against Roblox's own documentation (`github.com/Roblox/creator-docs`, commit c8bbcdb) and StudioR's record of Roblox's API.

| In the web game | Why it can't move | What gives the same here |
|---|---|---|
| Its code (JavaScript, three.js) | Roblox runs Luau scripts and nothing else | Written again in Luau. Strokes are proved the same: 600 drawn by a shaky hand are read alike by both (`tests/strokes.mjs`) |
| Its shaders (fire, water, glow) | There are no custom shaders | Glowing parts, particles, lights, moving arcs, Roblox's bloom and sun rays. At most 420 pieces at a time, fewer on a slow phone |
| Sounds and music made in code | `AudioStreamWriter`, the one way to make sound from numbers, "can only be used in Roblox Studio" | For now, sounds every Roblox player has on their device. Better: play the web game's own instruments into files and upload them. That works, and needs your yes |
| Models made in code at run time | The publishing way open to StudioR does not carry meshes made by script (`EditableMesh`), Roblox's guide says | Everything is built from Roblox's ordinary parts: bodies, stones, moves. Nothing to upload or load |
| Physics of loose stone and water | Hundreds of loose bodies would each have to be sent to six devices | The server keeps what matters (where a blow is, how big, what it is made of); each device draws the debris itself |
| Animations | Uploaded clips belong to an account | The joints are turned from code, over Roblox's own walk (`Motor6D.Transform`, which Roblox documents for this) |
| No server | Players' devices can't be trusted with who hit whom | The server decides every hit. Nonsense, floods and far targets are refused (`tests/player.mjs`) |

## Known and not solved

- **Where a player is** is still that player's own device's word, as in most Roblox games. A changed game could run fast or refuse to be pushed. See server authority in `PLAN.md`.
- **The built-in sounds were named from memory.** One that isn't there is silence and nothing else. The first thing to listen for.

## Not proved

Nobody has yet run this in Roblox itself: only on Roblox's own Luau, type checker and file format, in StudioR's stand-in for its engine. Open until
somebody plays it there: how the thumbstick and Jump sit beside our buttons, how avatars take the poses, how hard it is on an old phone,
what lag does to a fight, and saving between visits.
