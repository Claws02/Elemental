# Work log: Elemental

Newest first. One entry per piece of work, written in the same PR as the work:
what was done, how it was checked, and what's left. Plans live in [`STATUS.md`](STATUS.md).

## 2027-01-01 · Battle: up to eight at once, and movesets that are quick to make (`claude/eight-in-the-ring-20270101`)

- **Asked:** "up to 8 people can battle at the same time. Make a larger arena for this battle. Make it so people want to keep fighting other people as well." And: "make it easier to make and save my own movesets. Should be able to use the movesets in online play as well."
- **Did:** *Battle* (D-068): everybody for themselves for three minutes, nobody is ever out, and you score the number over somebody's head. An arena of its own (`scenes/battle.json`): 40 m of floor where the tournament has 26. Alone against seven, or with friends by a link, who can come in and go in the middle of a round. *My Movesets* (D-069): eight sets with names, made in two touches, saved as you go, and a row of them on every screen before a fight.
- **Found:** moves of your own already crossed to the other phone in a duel; they were three screens deep, in three sets called 1, 2 and 3, and no screen said they counted online.
- **Server:** a new kind of room (`server/src/fray.js`, the same file as the phone's). Duels and tournaments are as they were. A page that meets a server without battles says that they open soon. Uploaded Jan 1 after Caleb's "Update the server" (`server/README.md`).
- **Verified:** `unit`; `fray` (new): a round alone from the title and back, rounds fought by the computer, two browsers and eight lines through a real server, the cost of eight; `sets:mine`, `online`, `friends`, `tourney`.
- **Fixed on the way:** a friend who came in before a round's first moment stopped their game with an error; the computer's fighters were caught on standing stones, or went back under cover again and again. In 36 rounds fought by the computer: 18 to 49 falls a round by skill, scores close, and nobody of the computer's stood for more than 2.4 s (6.1 s before).
- **Not verified:** real phones, eight real people, heat and frame rate on an iPhone, and whether it is fun.
- **Next:** `PLAYTEST_22.md`.

## 2027-01-01 · Who is who in a fight (`claude/who-is-who`)

- **Asked:** "we should be able to easily identify who the player is by looking."
- **Found:** names over your opponents were 12 px lettering on the landscape, all in one colour; in a final of four you couldn't tell them apart from across the ring. A duel online called the other player by their elements, on two lines.
- **Did:** whoever you fight has their name at 15 px on a block of a colour of their own, by the seat they entered with (`WHO` in `src/data/couch.js`), with their health under it. An online opponent says "Rival"; their elements are at the top right, as before. Creatures in the story are unchanged. Your look was already yours to pick in the online duel's lobby and the tournament's (*My look*).
- **Verified:** `tourney:solo` checks the final's three names (own colours, whole, 15 px) and its pictures were looked at; `parsecheck`, `unit`.
- **Not verified:** on a real phone.
- **Left:** names of your own in online duels (only tournaments ask for one).

## 2026-12-31 · A home screen with three choices, and a better controller (`claude/simpler-home-20261231`)

- **Asked:** "There are too many buttons on the Home Screen … make it more neat and organized"; on the phone controller "switch the great move and the jump button", upright "keep the joystick in bottom left and swipe controls in bottom right with the jump and great moves still in the same area", and "Not sure why catch has a button at all."
- **Did:** the title is *Continue*, *Arena*, *Two Players*, and a small row under them (D-066). The controller has two buttons, *Great* over *Jump*, and an upright layout of its own; a thumb that rests catches (D-067). Bigger words on the title, the controls page and the controller.
- **Player counts on:** `SITE.counts` in `src/site.js` is the counting server, live on Cloudflare since Dec 31 ("Yes you can put the counting server up on cloudflare"), and the privacy page now says what is counted. Payments, ads and moving saves stay off.
- **Found:** a real iPhone has joined and played through the live server (84 ms, on mobile data).
- **Found in the iPhone app's check:** on GitHub's slower Macs the simulated iPhone's graphics are taken away in the middle of a frame of the first fight, while three is compiling a shader (`shaderSource must be an instance of WebGLShader`). It has happened on three pull requests; each time a run on a quicker machine passed the same code. Inferred: the simulator's graphics process is too slow and gets restarted. Never seen on a real phone. The check now says so, and where an error came from.
- **Verified:** `unit`; `core`, `you`, `online`, `couch`, `pad`, `tourney:solo,record` here, at iPhone sizes both ways up; `pad` measures where everything stands, and catches a shot with a resting thumb through a real server.
- **Not verified:** a count arriving at the live server from the public page; any of this on a real phone, and whether resting to catch feels right.
- **Next:** `PLAYTEST_21.md`, question 3.

## 2026-12-31 · Ready for the business side (`claude/business-ready`)

- **Asked:** ready for a traffic spike, easy to share, measurable, able to take money when switched on. No new gameplay.
- **Did:** `src/site.js`; `NET.web` reads it, and `Phones.js` knows a phone's page by the addresses in it. `src/ui/Biz.js` (sharing, counts), `src/ui/PassRoom.js` (a room in its host's look; nothing while the pass is off). `?play=` and `play/<id>/`. When Cloudflare's own daily limit is reached, a duel says that today is full instead of "check the connection" (`Link.js` `away`). Privacy page, terms and refunds (DRAFT), pass page; only the privacy page goes into the app.
- **Found:** the room server keeps Cloudflare's request logs for a few days, IP addresses included; the privacy page says so.
- **Verified:** `unit`; `qa/biz.mjs` (new: the real page and arena in Node, with a graphics card that draws nothing: links, invites, every end's Share, full, busy and down, the server with two addresses side by side); first download 723.8 KB before, 728.6 KB after.
- **Not verified:** a real phone, a real link preview in Messages, Paddle, a room in the pass's look through the live server.
- **Left:** `GO_LIVE.md` in CLAWGames.

## 2026-12-31 · Two players on one screen, and a tournament that leads on

- **Asked:** "make it so that elemental is a two player game as well … laptop to my projector and playing with two Xbox controllers, or … the phones just being controllers", "Split the screen", "change how the screen is split as well easily"; "clean up how tournaments end and where the player gets spit back out"; "Coins don't really matter right now"; "more repeated play".
- **Did:** *Two Players* on the title: two halves, either way round, for controllers, a keyboard or phones (D-064, D-065). Nineteen boosts, one of three before every fight, ten of them opened with coins (D-062). An end on one screen that says what happened, opens a boost, and offers one next match by name (D-063).
- **Mended on the way:** leaving a tournament put you into lesson 1 of 58.
- **Server:** nothing new on it. A phone uses a duel's room, as the server has it since Dec 23.
- **Verified:** `unit`; `couch` and `pad` (new): a whole match by two made-up controllers, every button, a controller unplugged; a whole match by two phones through a real server, straight and by the server, one reloaded in the middle, one gone, a room that gets old, a straight line that goes dead (GitHub's run found that changing rooms stopped the fight; mended); `tourney:boosts` (new) and the rest of `tourney`. The square was read back at 57 lengths with another reader. The climb with boosts, fought by a bot as good as Normal, 7 or 8 times each: won 5 of 7 on floor 9 (3 of 8 without), 4 of 7 on 16 (1 of 7), 1 of 7 on 21 (none of 8): about three floors easier, and still a slope.
- **Not verified:** real Xbox controllers, real phones, the projector, a real home network, two pictures on a real graphics chip, and whether it is fun.
- **Next:** `PLAYTEST_21.md`.

## 2026-12-28 · The iPhone app

- **Asked:** how much is left before the App Store, then "Build it".
- **Did:** the Xcode project, an icon and a launch mark, a second copy of the saves, a way on after a crash, links that work from the app, and a workflow that builds it and plays it in Apple's simulator (D-060, `IPHONE_APP.md`).
- **Mended:** one error in a frame used to stop the picture for good, on the website too. The next frame is now asked for first.
- **Checks:** the workflow first failed without starting: GitHub gave up after 15 minutes with no Apple-silicon Mac free. It runs on an Intel one now, where the same test passed.
- **Verified:** `unit`, `faults` (new), the *iPhone app* workflow.
- **Not verified:** a real iPhone: frame rate, heat, haptics, sound after a call.
- **Next:** `IPHONE_APP.md`, Before the App Store.

## 2026-12-28 · Your record

- **Asked:** "something to track wins and such? It should be displayed on our Home Screen or a tournament Home Screen."
- **Did:** a line on the title and on the tournament's first screen, and a page behind it (D-059).
- **Mended:** two tournaments in a row counted as one; one lost and watched to the end counted as two.
- **Verified:** `unit`, `tourney:record` (new): two won in a row, one lost and watched, closed and opened again.
- **Asked too:** what it costs to host, and for how many. `server/README.md`, The cap.
- **Not verified:** a real phone.

## 2026-12-28 · The server knows tournaments

- **Did:** Caleb said yes to the upload; `server/src` went to the Worker `elemental-online`, checked letter for letter before and after.
- **Verified:** two browsers on the real site and the real server, on GitHub's machines: all of `friends` and all of `online`. Before that, both on Cloudflare's own runtime (`wrangler dev`), which found that the server never answered a phone that hung up, so it couldn't come straight back; mended.
- **Not verified:** real phones, mobile data, more than two people.

## 2026-12-27 · The Climb

- **Asked:** "a mode where winning lets me continue and such and I want to get as far as possible with the challenges slightly getting harder as it goes on."
- **Did:** The Climb (D-058), beside the tournament: one life, floor after floor, a rule on the third of every five and more than one of them on the fifth; health that goes with you; left, it waits.
- **Verified:** `unit` (the slope, sixty floors, what is kept), `tourney:climb` (new). The slope, fought by a bot as good as Normal, each floor from full health: it won 6 of 6 on floors 1 and 3, 5 of 6 on 7, 3 of 6 on 9 and 12, 1 of 6 on 18, none on 20; one as good as Hard won 2 of 6 on 21. Fourteen floors in a row: no more memory, no more work a frame.
- **Not verified:** whether the slope is right for a person.
- **Left:** `PLAYTEST_19.md`, question 5. An idea after it: choose one of three gifts between floors.

## 2026-12-27 · A tournament with friends

- **Did:** up to eight phones in one tournament, through the server that duels use (`server/src/cup.js`, the phone's own referee letter for letter).
- **Verified:** `friends` (new): two browsers and a real server, from the room to a final with both in it; both screens agree on who stands where and on every hit; a page loaded anew comes back to its seat; the phone that ran the computer's fighters leaves, and the other carries them on.
- **Mended on the way:** a page loaded anew in the middle of a tournament stopped at its next win.
- **Not verified:** more than two phones at once, mobile data, and Cloudflare itself with this code.
- **Left:** the upload (`server/README.md`); two real phones.

## 2026-12-27 · Coins, cups and rivals

- **Asked:** "make it so I want to play these tourneys, add a coin system or something, look at what the best system would be for this. I don't want a battle pass system."
- **Did:** coins for how you fight, that buy looks and never strength; six cups, each with one rule of its own and a medal to win; a record against each of the fourteen (D-057, with what other games learned).
- **Verified:** `tourney:purse`, `tourney:cups` (new), `unit`, `sets:look`, `you`.
- **Not verified:** whether you want to press *Again*. Only playing says.
- **Left:** `PLAYTEST_19.md`, question 4. Ideas after it: colours for your fire, water, stone and wind; a cup of the week that is the same for everybody.

## 2026-12-27 · A tournament in the arena

- **Asked:** "let's make the arena into a tourney style game of duels. With the final being 4 people versing each other. I want to develop that side of it more." Then: alone on one phone first, to play it soon.
- **Did:** eight enter, two wins to the final, two losses and out; the final is four at once (D-056). Fourteen named fighters with portraits, a board between fights, a ring that closes, watching when you are beaten, a champion's moment.
- **Did, underneath:** what two phones say to each other in a fight is its own file (`training/Wire.js`), so that more than two can; the computer's fighters choose between several opponents and don't all fall on one.
- **What can't be done, and what was done in its place:** several duels at once on one phone (the others' are decided by how good each is, and shown on the board).
- **The title on a phone held sideways:** the four ways to play stand two by two, so that all of them fit.
- **Verified:** `tourney` (new: solo, out, final, length, cost), `unit` (300 tournaments refereed), the arena's probes, and `online`, since a duel's code moved.
- **The checks, quicker** (asked for: "Prove how else you could do this testing in parallel and do it faster"). Before: 117 minutes of work in 11.5, because one group alone took 11. Tried: two probes at a time on each machine, 7.7 and then about 6 minutes, but every run a different two or three probes failed only because they were slowed, so no. Kept: the long probes in parts, and eighteen groups about as long as each other, one probe at a time: 10.2 the first time, with `yard` taking twice as long as usual (it throws stones until one hits). The floor is the work divided by the machines, about 6 and a half minutes. And a merge that is, file for file, what its pull request passed isn't checked again: that was 117 minutes of machines each time, with the site waiting behind them to be published. Quickest of all while working: only the probes a change touches, each on its own machine, 2 to 4 minutes.
- **Not verified:** a phone, a thumb.
- **Left:** `PLAYTEST_19.md`; friends; a reason to come back.

## 2026-12-27 · ELEMENTAL for Roblox, the first version

- **Asked:** "Let's work on making really good Roblox games now, like let's make the elemental game into a Roblox game."
- **Did:** `roblox/`, apart from the web game: a ring for six with bots in the empty places, sixteen moves by the same strokes, six reactions with finishes, walls to throw through, four great moves, ranks that never make you stronger, and a first minute that teaches it (D-061). One file to open in StudioR, `roblox/Elemental.rbxlx`.
- **What can't move over, proved, and what was done in its place:** `roblox/docs/LIMITS.md` (the code, the shaders, sound made in code, models made in code).
- **Found by drawing pictures of it and by real physics, and mended:** boulders that flew over whoever was near; bots stuck on one move after a reaction; names never shown over bots; dashes that stuck to the floor; a player left behind when the lessons ended; a screen too wide for a phone held upright; stones between the camera and you.
- **Verified:** Roblox's own type checker on every script, every class and property against Roblox's list; 64 checks of moves, reactions, a player's first two minutes and what a changed game could send, on a flat floor and again with StudioR's real physics; strokes against the web game's; bots' matches with no error. In CI (`roblox` job).
- **Not verified:** Roblox itself, a phone, a thumb, ears, two real players. The pictures were drawn by a small program of our own and not by Roblox.
- **Sent to Roblox** the same day, to the private test place, through StudioR. Its check in Roblox's own engine ran out of its 120 s twice. Not explained: the first guess, a loop that `Save` began as it loaded, was wrong (it begins from `Main` now, and the check still ran out).
- **Left:** `PLAYTEST_20.md`; `roblox/docs/PLAN.md`.

## 2026-12-27 · The whole game: fights, music, faces, and you on the title

- **Asked:** "Take a look at the game. Let's make it 100x better. If you think something isn't possible, prove it's not. Then prove how else you can do the same function."
- **Looked:** every chapter, title to credits. What held it back most: the best of the game (the arena's moves) was not in the story; there was no music at all; you couldn't see who you were making; and faces were painted boxes.
- **Did, fights (D-052):** touch an enemy in any chapter and you have the arena's moves, as far as the story has taught you. The world is still done by hand. `training/Field.js`.
- **Did, music (D-053):** twelve pieces, fifteen instruments made in code, played as the fight goes. A slider in the pause menu.
- **Did, faces (D-054):** everybody blinks, looks, frowns, and moves their mouth when they speak.
- **Did, title (D-055):** you before the stone with the four elements; nine choices, seen on you as you make them.
- **What can't be done, and what was done in its place:** recorded players (instruments made from numbers); hearing it (pitch, key, loudness and spectrum measured); film faces (lids, eyes, brows and lips, which is what shows at that distance).
- **Mended on the way:** gliding was barred and falls cost nothing once the arena's body rules met the story (found by Skyreach's probe). And touching a bird on the first night locked on to it, where it has to be your own wild fire that gets away from you.
- **A check that was a throw of the dice:** `sets:others` asked for four *different* new moves out of a bot in 24 seconds. It uses them ten times in fourteen either way, before and after this work; how many different ones is chance. It counts casts now.
- **Verified:** `field`, `music`, `you` (new), the story's probes, the arena's, and the whole story played through by the driver.
- **Not verified:** a phone, a thumb, and above all ears.
- **Left:** `PLAYTEST_18.md`.

## 2026-12-26 · Special moves with no button

- **Asked:** "We shouldn't need another button beside jump to be able to do the special moves."
- **Did:** the star is gone. Hold the thumb still until it sparks (0.32 s), then let go, swipe or circle: the special move of that stroke (D-051, and the six other ways weighed there). A ring closes round the thumb and lights up, the hands glow, the list on the screen changes. The Lessons teach it, with the ring drawn where the thumb goes.
- **Probes:** a touch that went down, waited for the page and then moved now sparks on a slow machine, so they go down and set off together, as a thumb does.
- **Changed with it:** keeping an element up comes later (1.1 s and no longer 0.4) while there is breath for a special move; without it, as before.
- **Mended:** `tricks:worth` compared classes of moves on three casts each at somebody who walked by chance, and failed on one run in a few. They walk the same way for every move now, and each half of the check gets as many strong and weak ones.
- **Mended:** what falls in many pieces (Crystal Rain, Falling Stones, Downpour, Hail) was scattered by chance alone, and the same move on somebody standing still hit once or six times. The pieces are dealt out evenly now, over the same ground.
- **A slow phone:** a quick tap that the game hears of late is still a quick tap: the touches' own clock decides (`_late`). A check on GitHub's slower machines found it.
- **Moved:** Lavafall and Great Icicle land as wide as the ordinary moves from above (3 and 2.8 m, from 2.5 and 2.3). The same check showed them missing two walkers in three.
- **Verified:** `subtypes:spark` by real touch (all five, each at once and held; led; kept still; no breath; what shows), the Lessons for every element, steering, taking hold, swinging, a duel between two browsers.
- **Not verified:** a real thumb. Whether 0.32 s is right is `PLAYTEST_17.md`.
- **Left:** `PLAYTEST_17.md`.

## 2026-12-26 · Lightning, ice, lava and crystal

- **Why:** Caleb: *"Let's make even more moves. The moves all need to feel like they match the swipe that they correspond to ... I want more combos, we can start going into element subtypes and such while still keeping a simple and easy to understand UI. I don't want this so confusing a 10 year old couldn't figure it out ... we haven't even touched lightning yet. The sub types I think should take more breath"* (D-050)
- **Did:** twenty special moves (`data/subtypes.js`, `training/Subtypes.js`, `training/Arcs.js`), all from one sign beside Jump: a stroke begun on it, or a tap on it and then a stroke. Twelve more combinations and two more ways to end one. Bots use them; the Lessons have a chapter on them; *Every move* lists them.
- **Mended:** six moves that did not go the way they were swiped (Wind Blade, Twin Crescents, Mud Pit, Bursting Orb, Stone Slide, and Water Shield and Mist Veil, which traded places).
- **Fixed on the way:** Skipping Stone often died on the ground where it should have skipped: the ray for walls met the ground first, and called it a wall. This is what had turned CI red on the default branch. And a stone wall hit on its face now lets what it is made of decide (needed for the Mirror Wall).
- **Also fixed:** a loose stone the size of a fist stopped a whole swing of fire, water or lightning; it is swept along now (`PEBBLE`). Where two pools of the same lava or mud meet, they burn once and not twice.
- **Verified:** `subtypes` (every move hits; the sign by touch, both ways up; all 28 pairs; crystals, wet, mirror, cage, blizzard, lava), `online` (all 147 moves both ways; crystals, ice and the mirror agree on both screens), `unit`, about 200 rounds between bots, and the arena's other probes. Every move and pair looked at.
- **Not verified:** a thumb, a phone, a ten year old.
- **Left:** `PLAYTEST_16.md`.

## 2026-12-25 · Your move sets and your own fighter, online

- **Why:** Caleb: *"Let's make it so people can have their move sets they make/ edit their move sets for online mode as well."* and *"Can we also customize our characters for online play?"* (D-049)
- **Did, sets:** the online lobby has your three sets, their elements and My moves, while you wait and between rounds. More time to choose, and a countdown when the other waits.
- **Did, look:** My look (`MyLook.js`): nine choices with your fighter beside them. The hero wears it at once, and the other phone sees it as a round begins. Seven new kinds of hair, a hood, a circlet, a head wrap, a mask, round glasses and face paint, all modelled in code.
- **Changed:** the set you have on when you leave a duel is the one you have on in the arena.
- **Fixed on the way:** coming down on somebody who stood still left you perched on them, half a man up, for as long as they stood there. Now you step off (`Moves._perched`). An old check of the stepping stone met it now and then, and had been taken for a slow machine.
- **Verified:** `online` (two browsers through the real server: a move and a look changed by touch in the lobby; the other sees that move, is hurt by it, and sees them as they are, after a reload too; another set between rounds), `sets look` (both ways up, kept, undone), `unit` (what comes from outside is checked). Every choice looked at, front and back.
- **Not verified:** two real phones.
- **Left:** `PLAYTEST_15.md`.

## 2026-12-25 · Longer rounds, no teleport, upright view, no more floating off

- **Why:** Caleb: *"Well I was saying that the rounds are currently lasting about 15-35 seconds, I'd rather they last between 30 seconds to a minute. I think let's get rid of the teleport, it's a bit too confusing for players when someone else does it."* (D-047)
- **Did:** a blow takes about half its harm off the bar, on both sides (`ROUND.toll`); power II and III, and great moves, timed to the longer round. Trade Places is out. A saved set that held it falls back to the usual move there.
- **Did, camera:** held upright, the phone shows the ring from further off and higher (D-048).
- **Fixed:** floating up for good. Knocked over or frozen while climbing onto something, the hero kept the climb's weightlessness, and the next Fissure sent them up without end. Made to happen here first, 36 m up and rising after four seconds. Also a limit of 3.2 s off the ground for anybody.
- **Verified:** `tricks` (thirteen rounds between bots: about 40 seconds; the same blow takes the same share of both bars; all 127 moves cast, and nobody jumps; `aloft`: five ways of being knocked off a climb, and two minutes of a hard fight), `arena upright`, `online`, and the arena's other probes.
- **Not verified:** a person's rounds.
- **Left:** `PLAYTEST_14.md`.

## 2026-12-25 · Power that fits a round, eight tricks, stones for earth

- **Why:** Caleb: *"let's just make sure the bring down a stone just works when I have earth selected. As well as rolls a bit longer. Then let's see what other moves we can add. And see how we can do for power scaling for all of the moves and such. Most of my rounds in the arena last 15-35 seconds."* (D-046)
- **Did, stones:** only for whoever has earth; the blocks roll 34 and 27 m and slow to a stop.
- **Did, power:** every move measured, then scaled by how long it takes; what falls leads a walker; one power for each fighter that grows from harm given and half of harm taken, II at about 6 seconds and III at about 13, shown on screen.
- **Did, moves:** Slow Fuse, Burning Double, Called Stone, Burrow, Rain Cloud, Water Tether, Second Wind, Trade Places (`Tricks.js`). 128 in all.
- **Fixed on the way:** trading places online: the phone that heard of it second put both in the same spot.
- **Verified:** `tricks` (new, in CI: the eight, how you grow, 104 moves thrown at a walker, eleven rounds), `sets`, `control`, `online` (four new checks), and the arena's other probes. The eight filmed and looked at.
- **Not verified:** a phone, a thumb, and a person's rounds: the 15 to 35 seconds are measured between bots.
- **Left:** `PLAYTEST_14.md`.

## 2026-12-25 · Their shot, a drawn wall, a standing stone

- **Why:** Caleb: *"Let's talk about what other moves there could be that make the game give the player more control of what happens in the game."* Of five ideas he chose *"Draw it / Take theirs / Bring down a stone".* (D-045)
- **Did:** `Take.js` (what they threw is yours under the thumb), `Drawn.js` (a wall or ice goes on along the thumb's line), `Topple.js` (a standing stone comes down where you point, and its blocks stay as cover). Bots do all three, the lessons have a chapter for them, and both screens of a duel agree on them.
- **Changed:** a wall no longer slides after the thumb. Locked on, a shot under the finger is taken, not caught into the game's own hand.
- **Verified:** `control` (new, in CI: each by touch, and the bots), `online` (three new checks), the new lessons by touch for every element, and the arena's other probes.
- **Not verified:** a thumb on glass; whether a shot at full speed can be caught.
- **Left:** `PLAYTEST_13.md`.

## 2026-12-25 · The great move's sign, above the crosshair

- **Why:** Caleb: *"Let's move the big power to be right above the auto lock crosshair."*
- **Did:** the sign stands right above it, in one column with it and the jump. The list of moves went in from the edge to make room. The sign is nearer the edge of the glass now than the thumb's reach is long, so to that side the reach fits in the room there is, and the farthest right can still be asked for (`Training.greatDrag`).
- **Verified:** `great lead` (where it stands, nothing else there, led by touch to both ends), `swing thumb`.
- **Left:** `PLAYTEST_12.md`, with a thumb.

## 2026-12-25 · The arena's look, and the ordinary moves

- **Why:** Caleb: *"Let's see what we can do for our regular moves as well to make them feel real and extraordinary. Let's make a completely visually appealing game. Also, the special moves should take a while to charge up".* (D-044)
- **Did, the place:** a ring of standing stones at sunset, a floor laid in rings whose runes light up where a strong blow lands, bowls of fire (`Stage.js`, `Kit.js` `inlay`, mood `arena`).
- **Did, the matter:** explosions, dust, spray and steam with volume, lines behind whatever is fast (`Bursts.js`); waves that break, water that falls in ropes, stone cut in faces (`Matter.js`). Every one of the 120 moves uses them.
- **Did, the weight:** `Training.onBlow`: by how strong it was, the world stops, the camera comes in, the floor answers, and whoever was hit is bent by it.
- **Did, the charge:** great moves take about a minute of hard fighting, and are kept from round to round; marks at a third and two thirds; it shows on the body.
- **Fixed on the way:** a splash's texture tore along one side (its angle jumped there).
- **Verified:** `arena` (new, in CI: the stage, a blow, eight moves' matter and that it goes again, the charge, the cost at a quarter of the processor's speed), and the arena's other probes. All 120 filmed before and after, looked at, the weak ones redone. Drawn in software, a whole picture takes about a tenth longer than before.
- **Not verified:** a phone's graphics chip, and a thumb.
- **Left:** `PLAYTEST_12.md`.

## 2026-12-24 · Great moves

- **Why:** Caleb: *"Let's really see what we're able to do, push the possibilities of what moves can be done. Those were good, but they can be amazing."* And: *"If you think you can't do something, prove it. Then prove the other possibilities that get the same output."* (D-043)
- **Did:** one move of each element as big as the arena, led by the thumb from a sign that fighting fills (`Great.js`, `GreatLook.js`). A hand of stone, a serpent of water, a sun, a storm. Each has its own light and camera, and each leaves the ring changed. They take up fire, water and ice on their way, and two can be led into each other.
- **Did, the weaker ones of the last round, filmed again:** air could hardly be seen. It throws blades and ropes of wind now, all of it, old moves too (`Matter.blade`, `rope`). Hail falls as icicles as long as an arm. Breaker is a wall of water. The numbers are as they were.
- **Did, the last blow:** a round ends with a slow look from beside whoever it felled.
- **Did, the ground:** `Terrain.dent` and `mend`: a real hole, drawn and solid, in the frame of the blow.
- **Did, the others:** bots raise them, aim them and run from yours; a step in the Lessons; online, on both screens in the same place.
- **Limits tried, not assumed:** `TRAINING.md`, *Great moves*, the last table.
- **Verified:** `great` (new, in CI: each by touch from the first hit to what it leaves; what it takes up; two meeting; lost; the most it can do; bots), `online` (three more steps), `training`, `stories`, `sets`, `steer`, `swing`, unit. Every one filmed, looked at and redone at least once: the hand three times.
- **Not verified:** a thumb, and a phone's graphics chip.
- **Left:** `PLAYTEST_11.md`.

## 2026-12-24 · Your own moves: forty more, and sets

- **Why:** Caleb: *"Let's see what else we can do for moves and move sets, I feel like we can do more customization even have even more moves."* (D-042)
- **Did, moves:** two more for every stroke of every element. They split, come back, skip, wait, lie there as traps, walk in a row, come from both sides, drain, hide you, or pull (`Moves.js`; the numbers in `data/training.js`, `N` and `MORE`).
- **Did, sets:** the match → *My moves*. Any place takes any move of its own stroke, a stroke can be another of your elements', three sets are kept, *Surprise me* deals them (`Sets.js`, `MySet.js`).
- **Did, the others:** *Same as you* has your set; better bots bring new moves of their own and know what each is for; a duel online sends the move you put there. An older page ignores a move it doesn't know, so both phones should have reloaded.
- **Fixed on the way:** nothing as heavy as Boulder Drop had fallen from straight above before, and a Crosswind let it through untouched (`stories above` found it). It is shoved out from over whoever stands there now.
- **Verified:** `sets` (new, in CI: each of the forty cast at somebody standing there; each new thing it does; a set chosen by touch, thrown, and kept after a reload; bots and Lessons), unit (120 names, every place with every move, the harm of the new ones held near the others'), `online` (a chosen move and a trap cross over), `training`, `stories`, `ui`. All forty filmed and looked at.
- **Not verified:** a thumb. Whether the new moves are as good as each other is arithmetic so far.
- **Left:** `PLAYTEST_10.md`.

## 2026-12-24 · The arena's screens, and the sandbox gone

- **Why:** Caleb: *"Let's get rid of the sandbox, the training arena is a lot better. Let's also clean up the training arena UI, make it easier to navigate, less buttons. Make it easier to change my elements and the opponents elements."* (D-041)
- **Did:** one screen for the match (`Setup.js`): you on the left, them on the right, who they are, *Fight*. Your elements and theirs show at the top of the screen, and touching either opens it. One touch changes an element. The rest is switches in one menu, with the way back to the title. The story's rings, compass and gear are hidden there. From the title, the match comes first.
- **Did:** Sandbox off the title. The courtyard scene stays for the tests, as `?scene=courtyard`; `?scene=sandbox` is gone. Somebody who joined a duel by its link can now get to the title.
- **Fixed on the way:** `smoke`'s loose plank failed now and then (last on the default branch, 25b8ea5): a stone lying nearer the finger was taken instead. The test clears the ground first.
- **Verified:** `training 1 10` (one touch, mixing, a golem to a duel, no scrolling at 667 x 375, 852 x 393 and 390 x 844), `ui`, `core`, `online`, `smoke`; the rest by CI.
- **Not verified:** a thumb.
- **Left:** `PLAYTEST_09.md`, now with the new screen in it.

## 2026-12-24 · How you swing is how the move is made

- **Why:** Caleb: *"let's see how much control we can give the users with keeping it very intuitive, thinking about how each move actually works in real life and trying to match that."* A stroke's speed, size, slant and direction were read by nobody (D-038).
- **Did:** `Swing.js` reads them from the strokes there already are. Slow is hard, a flick is quick; long reaches, short is tight; up or down, a lean sends it round that side; sideways, rising goes over a wall and falling takes the legs; circles are as wide as drawn and turn the way they went. An ordinary stroke is unchanged. Bots and online do it too.
- **Did, the eighty held against a body:** seven kinds that didn't match, mended (`TRAINING.md`, *How you swing*).
- **Changed by it:** a Wheel of Fire comes in from the side now, so it can go round a raised column in the middle. One it runs into still stops it (`stories wall`).
- **Lessons:** a chapter, *Your swing*, six steps. A switch in Setup. The words under the move's name say what was read.
- **Verified:** `swing` (new, in CI: strokes made by touch, timed), unit (all eighty: hard and quick trade within 12%), `online` (a move is as hard and from the same side on both screens), `steer`; every attack cast seven ways at somebody standing still; the rest by CI.
- **Not verified:** a thumb. The numbers for slow, fast and leaned are from drawn strokes and judgement, not from a phone.
- **Left:** `PLAYTEST_09.md`. Then, if it holds, the same reading for the story's own controls.

## 2026-12-24 · Falling at your own weight

- **Why:** a phone playtest: every fall was a slow float. It should be so with air only (D-037). Training Arena and duels only.
- **Did:** the glide opens only when air is the element last used (`Ride.js`, `_airy`); what you use by hand counts as used, so a swipe down follows it as well (`Hands.js`); Waterspout's hover is gone; a fall never hurts in the arena.
- **Checked:** `qa/stories.js fall` (new, in CI), which failed before: five metres in 5.3 s with every element; now 0.7 s with earth, fire and water, 5.3 with air. An ordinary jump 0.6 s, was 1.2. The same at about 10 frames a second. `training.js 6` then found that sweeps (Fire Fan, Water Sickle) missed out of a jump half the time: their aim was set as they began, and now the thrower falls meanwhile. They keep aiming at the same place (`Moves._sweepsOn`); all 20 attacks from the air hit at five timings and distances, but for the areas that don't reach 7 m.
- **Left:** a phone: is there still time to get a move out in the air?
## 2026-12-24 · The camp at the Cistern was Thessaly's (story PR 5)

- **Why:** Lesson II's fire had no owner, and the man in grey was only ever met at the end. Caleb's call (2026-12-24): *"Yes, make it Thessaly's."*
- **Did:** with the fire out and Cael up on the rim, an old man comes out from behind the tents in Bram's blanket. He asks *"does it ever get away from you?"* (three answers, `camp.answer`), leaves a silver coin with no face, and goes north. Cael misses him by a minute. Nobody says his name; the save calls him the traveller.
- **Did, the clues:** Doran's coin (if you asked who paid him), Vorn's scholar asked her the same thing, Cael was asked it once, and the traveller speaks at Thessaly's pitch.
- **Did, the end:** in the Rotunda he says you've met, and quotes your answer. If you spared him, the blanket comes back.
- **Tool:** `story-graph.mjs` knows that `0` is what an unset flag reads as.
- **Verified:** scenes, story graph, unit; `cistern` (the meeting, Cael gone and back, nobody names him), `ending` (each of the three answers quoted, and nothing said to someone who never met him), `emberwall`, `playthrough` (New Game to the credits, 151 steps); the rest by CI.
- **Not verified:** a person: whether anyone works it out at the coin, and whether that's too early.
- **Left:** his face is a block head, so the voice, the blanket and the question carry it. `MASTER_PLAN.md`, item 6.

## 2026-12-24 · Act V: the Orders remember you, and Thessaly's plan adds up (story PR 4 of 4)

- **Why:** four Orders judged you without a word about what you'd done in their countries; he had the wrong stone on his plinth and no reason to have cut Veyra's (D-040).
- **Did:** each captain speaks to your choices; shown the cut, they end the fight early; both Orders come to the Rotunda whatever you vow (they promised to, and didn't); Cael's notebook has your answer at the forge in it; the Watchstone's wedge is on the plinth and Veyra's is explained; Isolde no longer contradicts herself; the Empress has heard if you ran; the last line remembers the first minute.
- **Verified:** scenes, story graph; `glass`, `halcyra`, `ending`, `emberwall`, `talk`; the rest by CI.
- **Not verified:** a person.
- **Left:** the question about the camp, then the top of `MASTER_PLAN.md`.

## 2026-12-24 · The Marches and Skyreach: the Fire and Air lessons are used (story PR 3 of 4)

- **Why:** *"I can't bank it. Nobody can,"* and nobody asked you to, straight after the lesson about holding a fire. Skyreach's one fight was best won with Water (D-040).
- **Did, Cindrel:** you bank the great forge after the Slagheart. The forge object can now *run*: it climbs by itself and Fire on its heart draws the heat off (`runs`). What Vorn says after depends on whether you marked it. The birds are explained; lava is taught by her, as a warning.
- **Did, Skyreach:** the kites ride your wind and the cyclone brings them down; ice has its own short lesson; firestorm is a warning; two ways for Bram to leave; Cael's note depends on what you asked him at the Watchstone.
- **Engine:** the forge's `runs`; the reaction `playerIce`; a variant of a line can change who speaks.
- **Found by the playthrough and fixed:** Cael, standing by the forge, took the touch meant for it. What a step waits for now comes before a bystander however the step can end (`Story.asking`).
- **Verified:** scenes, story graph; `emberwall` (the forge really banked with a held thumb), `skyreach`; the rest by CI.
- **Not verified:** a person; whether drawing heat off reads at once after a lesson that put it in.
- **Left:** PR 4.

## 2026-12-24 · Act II: each place asks for what the last one taught (story PR 2 of 4)

- **Why:** you left the Water lesson for a sea wall and closed it with Earth; the Fire lesson never said the two things the ending leans on (D-040).
- **Did, Saltmere:** the three stones raise the wall short of the tide; its own wheel, driven with a stream, raises the sill. A Tidal Wave drives the flood back. The man in grey warned Lowtown to sleep uphill. Tide-Slide is taught here, by Nerys. Cael says why it's the Marches next.
- **Did, the Cistern and the Cold Forge:** mud has a line of its own; *lids, not locks*; *put it down where it hurts nobody else*; the dash is taught in words.
- **Verified:** scenes, story graph; `saltmere`, `cistern`, `forge`, and the rest by CI.
- **Not verified:** a person; whether the extra minute under the tide is tense or a chore.
- **Left:** PRs 3 and 4.

## 2026-12-24 · The story read beat by beat; Act I made to follow (story PR 1 of 4)

- **Why:** asked for: a deep look at everything Elemental could be, a master plan, and first the story, "from challenges to scripts".
- **Did, the reading:** every step of all eleven scenes: `AUDIT_STORY_2026-12.md`. The plan, with a list of future moves: `MASTER_PLAN.md`. The rules the story now keeps, and its canon: D-040.
- **Did, a check that stays:** `scripts/story-graph.mjs` (`npm run story`, and in CI). It walks the story with the least able and the most careful player and fails if a practice is over before it starts, a move is taught twice, or a flag is read that nothing sets. On the version before this it finds six faults, each a real one.
- **Did, Act I:** Cael says who he is and why he's there; the stone, then the choice, then the charm; the Gate lends *raise* instead of teaching it, so the yard's drill happens (it was skipped: the Gate had given a higher Control than the drill asks for); the drill wants two soft set-downs whatever your level; Doran's silver has a reason (a cut stone under the slide); Varn's warning came before there was a Conduit, and somebody notices; slam moves to Cindrel; people answer what you chose with Maren, Doran and Varn; the epilogue's page for the Reach mixed up Doran and Hobb and read a flag nothing sets.
- **Engine:** the action `lend`; a flag condition with `min`; lines that read the save now work for people you tap too (`story/fill.js`).
- **Verified:** unit, scenes, story graph; the probes `prologue`, `gate`, `yard`, `thornwick`, `ruin`; the rest by CI.
- **Not verified:** how it reads to a person. No one has been watched playing it.
- **Left:** Act II, the Marches and Skyreach, Act V: PRs 2 to 4, each on top of the last. One question for Caleb: whose camp burns at the Cistern (`MASTER_PLAN.md`, last section).

## 2026-12-24 · The phone's own speed card

- **Measured on an iPhone** (`?bench=arena`, PR #20's version, before the new moves): calm 59.4 fps (slowest 1% 45.5, 1.4% late), a fight 59.9 (45.5, 1.7%). The game itself takes about 3 ms a frame, a still picture 5 ms: of 16.7. Glow, people and scenery about 1 ms each; ground, grass, elements and sky under what the phone's clock can tell.
- **So:** the ground is not next (headless it was a third; on the phone it isn't). What is odd: the picture was drawn at 1.2× and level 2, then 1, where it starts at 1.5× and level 0, though by these numbers there is room. A guess, not checked: slow frames while the arena loads take the picture down, and it climbs back a step at a time.

## 2026-12-24 · Eighty moves you can lead, and swiping down

- **Why:** a phone playtest: the moves didn't make sense together, swiping down did nothing, and what you throw should be yours to control. The list, steering after casting and the down swipe were chosen from three questions and approved as a list (D-036). Training Arena and duels only.
- **Did, the list:** 80 moves (`src/data/training.js`), each where its direction says; 16 are new. A new kind, `sweep` (something swung round in front of you), and leaps that hurt as they leave, shots that seek, stones that orbit, a rock that rises under you, a curtain of fire, a flat burst that presses shots into the ground.
- **Did, steering:** `src/training/Steer.js`; the thumb's side in `Motions.js` (`strokeEnd`, `beat`) and `Training.js`. Online it crosses the line about twelve times a second at most. Computer Wielders do it a little (normal) or often (hard).
- **Did, combinations:** nine, in `src/training/Chains.js`. The list on screen says when one is there to be made. Hard Wielders go on to them.
- **Did, bodies:** five wind-ups and five follow-throughs, each changed by standing, going in, backing off or being in the air (`art/HeroModel.js`).
- **Found by the new probes and fixed before it left:** a slow drag after a rest was taken for a swipe; a corner drawn fast was missed; the last word on where a thumb led was lost online if it came too soon after the one before.
- **Found by the lessons' probe and fixed:** Flame Pillar and Fissure threw people so low (0.5 m, 0.75 m) that they had landed before a Spike could be made: both throw as a geyser does or higher, and whoever is thrown hangs a moment at the top. What still fell from one lesson, and the wall you had raised, were in the way of the next: each step starts on clear ground. A lesson of three strokes showed two.
- **Two people charging each other, fixed:** one could hit before the game saw that they had met, more often the slower the frames. Now they always meet (`stories.js clash`: 0 of 3 before, 3 of 3 after).
- **A Spike on a slow phone, fixed:** at 10 frames a second the swipe takes about 0.4 s to read, and they had landed by then. A swipe begun while they are up counts (none of 27 missed since).
- **Resting, then dragging, on a slow phone, fixed:** at 10 frames a second there were two frames for it before the jet began. There are at least five now; at 60 nothing changes.
- **The lessons' driver** tried ever earlier when it had answered too soon: 5 tries where 1 or 2 do. It tries later first.
- **Protocol:** one new message (`b`), passed on by the server unread, so the live server needs no change. The names of moves changed places: two phones must both have the new version, which Pages gives them on a reload.
- **Cost, headless:** a new move adds at most 28 draw calls to a calm arena, an old one 27.
- **Verified:** `qa/all.sh`, all 17 groups, before the last fix to the Spike; that fix by itself, 27 times at about 10 frames a second. After it, all six arena groups; and `steer` at about 10 frames a second (`THIN=0`), where one check's quick tap was sent so slowly that it was a hold: sent at once now. Not run: `qa/playthrough.js`.
- **Not verified:** a phone. Whether steering is ever started by accident by a real thumb is the first question of `playtests/PLAYTEST_08.md`.

## 2026-12-23 · Fewer things to draw, and a speed test for the phone

- **Why:** a phone playtest: frames are lost in the arena, in duels online, and in a quiet arena too.
- **Did:** (1) a person near by is one jointed mesh per material, not about 20 parts (`Kit.fuse`). (2) The scene is drawn into a picture of its own for the glow and grade, instead of being copied off the screen in the middle of the frame (`engine/Post.js`). (3) Dark lamps, and lamps too far off to reach a pixel, are stepped over in the shader (`engine/Lights.js`). (4) `index.html?bench=arena`: a minute, nothing to press, and a card that says what each part of the picture costs on that device.
- **Measured, headless:** a calm arena with three others, 148 draw calls → 89, the same triangles. The lamps: the same picture to the last value. The time of (2) can't be seen without a phone: no difference here.
- **Walls that a thrown stone hardly wore, fixed** (yours, thrown by hand): a stone stops at a wall's face, but the game asked whether it would reach the wall's middle within two steps. When one frame held no step and the next two, it had struck and bounced before anyone looked, and the wall was none the worse: about 1 throw in 50 here. `stories.js hands` puts a stone in that state: 7 of 9 miss before, none after.
- **New probe:** `qa/speed.js`.
- **`qa/yard.js` counted the pile at an unlucky moment** (GitHub met it: 3 stones, not 4). A stone set down by the plate can roll 40 m down the hill and is replaced when it stops, about 1.8 s later. Stopped there on purpose, the old check fails and the new one passes; it now also throws a stone and sees it crumble.
- **Not verified:** a phone. The ground is still the largest single part (about a third, headless); it is left as it is until the phone's own card says it matters.

## 2026-12-23 · Faster checks, and what they had been too slow to see

- **Why:** a pull request waited 25 to 40 minutes for its checks. Measured from CI's own logs: about 120 minutes of probes, in nine uneven groups, run twice for each push (`push` and `pull_request`); one probe, `yard.js`, took 13 to 23 minutes alone. Most of it was drawing, without a graphics card, pictures no probe looks at.
- **Did, the checks:** (1) `qa/thin.js`: a probe draws about one picture a second; the game itself runs as it is, at 50 to 60 steps a second instead of 1 to 15. `look`, `particles` and the element part of `stories` read their pictures and still draw all. (2) 17 groups of about the same length instead of nine; `world.js` can be split (`world:1/2`). (3) Once per pull request update, and again for what is merged; a newer update stops the older run. (4) `qa/unit.mjs` fails if a probe, or a part of a split one, is in no group. (5) `qa/all.sh`: all of it on one machine.
- **Given up:** the second run of every commit, which now and then caught a rare failure the first had missed. Run a new or changed probe several times before pushing it.
- **Earth Slam that nearly killed you, fixed** (in the story too): at 60 frames a second the slam could end a hand above the ground and the feet touch one frame later, still at the slam's speed: a fall. 6 of 24 slams took about 92 of 100 health at 57 fps, none of 24 at 18 fps (`src/elements/Mobility.js`). `qa/moves.js` slams twenty times.
- **Ice underfoot that was slipperier the faster your phone, fixed** (arena and duels): what your steering did on a frozen puddle shrank with the length of a frame, about 1 m/s gained in a second at 60 fps and five times that at 10. It is one share now (`STATE.slick.grip`), as it felt at the slow rate it had been tried at. `qa/stories.js states` steps it at 12 and 60.
- **Checks that leaned on a slow machine:** `abilities.js` measured a frozen hound while it slid off the ice it was put on; `training.js 19` caught the ball of wind in mid-bounce; `prologue.js` answered a question before it was asked; `training.js 10` gave the bots too little time to show their moves.
- **Also from repeating them:** `creatures.js` put a hound beside hay that was not yet alight, and at full speed it was gone before it was (held there until it burns; GitHub met it). `abilities.js` threw its rock along the ice arch, where the pond's rim is hit first (now across it, from a clear side), and timed a hound in mud from a standstill (now at full stride); `core.js` gave a piece of wood 1.5 s to catch fire however slow the machine.
- **Verified:** `qa/all.sh`: 15 of the 17 groups passed; the other two (the new ice check's own start, and `core.js` above) pass since. Each changed probe then 3 to 6 times in a row. The slam and ice checks fail on the code before this (8 slams of 20 hurt). Unit and parse checks. Not run: `qa/playthrough.js`.
- **Measured for next, headless:** one frozen instant of a four-way fight, drawn again with one thing hidden (error about 2 ms of 69): ground 25, people 12, the elements 7. The people are 138 of its 156 meshes. `yard`'s time and this are from a machine without a graphics card; a phone's shares may differ.
- **Not verified:** the time on GitHub's own machines; a phone.

## 2026-12-23 · Read the opponent, and 60 frames a second

- **Did, the rings (D-035):** off unless asked for (Setup, "Warning rings, for beginners"). Computer Wielders used to hold one pose and then make the move; they now make it in the open from the start, as a player does. Eight wind-ups by what is coming, with the element gathering bigger and where the move will come from. Same for the player and whoever they duel online.
- **Did, the frame rate** (a phone playtest: "fps took a major hit"): (1) the quality control acted only under 34 fps and climbed until 52, so a phone could sit between; on made-up phones it held 35 to 55. `src/engine/Pace.js` holds them at 59 to 60, remembers a step that failed, and keeps the good picture in Low Power Mode. (2) Every round of the arena left its people's shapes on the graphics chip: 159 to 693 in 24 rounds, now level at 114. (3) The sky is drawn last, so only where it shows.
- **Measured, headless, a still arena:** the four merges since online duels added about 6% to a frame; the visuals of D-028 about 30%. Drawing the sky last takes back about 10%, with the same picture (52 pixels of 334,836 differ, on moving leaves). Being online costs 0.06 to 0.15 ms a frame.
- **A fight that died, fixed (in the game since the four rides, D-034):** a computer Wielder that took a ride in its very first frame had never chosen a distance to keep, so off the ride it stood nowhere (NaN), and so did everybody it touched: they all stopped. Seen about one run in six of `qa/training.js 10` on a busy machine; about 1 round in 125 of a hard free-for-all at 60 fps, by the odds in `SKILL`. Now forced to happen in `training.js 10`: all four lost before, none after.
- **Checks that were wrong, not the game:** `training.js 18` now knows that a ride's ending is quick on purpose (0.08 s, D-034: the ride itself is what you see coming). `training.js 10` started its round before it was watching, and let go of a ride on the exact frame it could have been too soon. `stories.js states` tapped by a timer that a busy machine runs late; it taps by the frame now, and says how often. `training.js 8` asked who won after the next round had begun (3 s later) if the machine was slow; it is written down as the round ends. `controls.js` measured how near a thrown stone came once per picture, and on a slow machine it goes 2.5 m between two: throws that passed at 0.46 and 0.41 m were read as 3.80 and 1.16 (the limit is 1.2). It measures at every step of the physics now; 21 of 21 locked throws hit.
- **Stone walls that thrown shots hardly wore, fixed** (in the game since D-029; CI met it as "a stone wall stops a stone: the wall 0 the worse"). A shot whose frame ended inside the wall's face was stopped by the stone but counted for nothing: no wear, and no block for whoever stood behind it (the deed that opens Counter). By measure, about half the shots at 60 frames a second and all of them at 120; at the 12 this machine draws, one in five, so the probes seldom saw it. `stories.js clash` now steps the moves at 60 and 120 (3 of 6 and 0 of 6 before, 6 of 6 after). Walls will break sooner on a phone than they did: their strength (`hp`) was never felt there, so it may want tuning after play.
- **Opponents that fell out of the world, fixed:** now and then a dive (Earth Slam off a short hop, 17 m/s down) pressed a computer Wielder through the height field; they fell away and the round was yours. CI met it as a bot that made two moves in twenty seconds. Caught frame by frame here, once in 97 rounds; how often on a phone isn't known. They now have the guard the hero has had (`PlayerController`): under the ground, back up. Forced in `training.js 18`: 20 m down and "won" before, on their feet after.
- **Verified:** every browser probe CI runs, unit and parse checks, locally. After the bot fix: the arena, `stories.js`, `online.js` and the 22 probes for the story scenes and the rest of the world. Not run: `qa/playthrough.js`.
- **Not verified:** a phone. That the old control is why the playtest's phone slowed is an inference from the simulation. `playtests/PLAYTEST_06.md`.
- **Left:** the ground is about half of what an arena frame costs to draw; next if `?bench` says it is still too much.

## 2026-12-23 · Online duels point at the live server (`claude/duels-server-live`)

- **Did:** Caleb asked (Dec 23) to set ELEMENTAL up on Cloudflare like CLAWGames. `server/` (this branch's copy, unchanged) was uploaded through the Cloudflare connector as Worker `elemental-online` in his account, with the Durable Objects `DuelRoom` and `Count` and `ORIGINS` from `wrangler.toml`. `src/data/net.js` `url` is now `https://elemental-online.calebtlawson.workers.dev`. `server/README.md` says what is live and how to upload a change (it isn't linked to GitHub).
- **Verified:** `/status` answers `{"open":true,"used":0}` to the website's origin (CLAWGames' `live` CI job, which checks it daily). `qa/unit.mjs` passes. `qa/online.js` still plays against the local Node server (`?server=`), so it doesn't cover the Cloudflare copy.
- **Left:** a real duel on two phones (Wi-Fi and mobile data).

## 2026-12-23 · Carried by your element

- **Did:** D-034, in the arena and duels only. Swipe up and hold: a stone slab that lays its own ramp, a water jet that bends as you swing, flight on fire from palms and feet, a ball of wind that rolls and bounces (`src/training/Ride.js`). Steered by both thumbs, paid for in breath, seen online, ridden by bots. Six deeds open six things on top of what you had (`src/training/Mastery.js`): an ending for each ride, Counter, Quick Hands. A lesson for it in every set. The game's own glide can be barred for a drop (`Glide.barred`).
- **Changed on purpose:** holding a swipe up no longer throws stone after stone; with Earth alone, holding any other motion still does.
- **Verified:** `qa/stories.js ride`, `qa/training.js 19` (simulated thumbs), `qa/online.js`, unit, and every other arena probe.
- **Not verified:** a phone: `playtests/PLAYTEST_05.md`. Balance of the rides against each other.
- **Bots and the ends of rides:** CI found that `qa/training.js 10` still knew only the sixteen moves. It now asks that a ride's ending comes only from a bot that took that ride, and never from an easy one.
- **Two crashes in the rides, fixed before anybody played them:** running another rider off theirs froze the game (CI met it with bots), and so did a burst with nobody to aim at. Both are in `qa/stories.js ride`, seen to fail before.
- **`qa/stories.js`, how much of the picture a move fills:** taken at three fixed moments, which a busy machine could skip past for a move seen a fifth of a second (Falling Gale). It now also stops in the frame the move lands.
- **`qa/training.js 18`, the ring that closes on you:** missed when the fight before it had already been won: nothing warns you after a round, rightly. That step has a round of its own now.
- **Left:** attacks you steer after throwing them; phase 2.
## 2026-12-23 · The world blames whoever did it

- **Two mistakes in the game, older than this work, found through a CI failure** (`Damaged:environment` for a wall the player broke). Several hits in one frame: the last one answered for them, so a loose stone touching the wall as yours broke it cleared you; now the one that did the most answers. And a stone knocked into a wall by the one you threw was nobody's; now it is yours, for the same six seconds (`src/world/Blame.js`).
- **Verified:** both made to happen, before and after (`qa/smoke.js`). Which of the two CI met is not known.

## 2026-12-23 · Three probes that failed in CI

- **`qa/smoke.js`, water on a burning plank:** reproduced here at full speed. The camera glides on for half a second once a stream starts, and the test pointed its finger once, at where the plank had been: 24 px off, on its edge, so now and then the water missed and the plank burned through. The finger now stays on the plank, as a thumb does. Not a change in the game.
- **`qa/online.js`, one walks and the other sees it:** gave up after six seconds by the clock. If the walker's machine draws nothing for that long, it tells nothing, and the other screen shows it a quarter second further on. Holding its frames back by hand gives the same failure; that CI's machine did that is inferred. It now counts in what both games have drawn, and says what was last heard if it fails.
- **`qa/ui.js`, the thump that wasn't heard:** every sound played, but the test listened a sixth of a second at a time, and a machine that stops for longer misses the loud part. Stopping it for half a second gives CI's own reading (0.015); listening two thirds of a second at a time gives 0.2 and up under the same stops. The limit (0.02) is unchanged.

## 2026-12-23 · Phase 1 of the fights: what the third playtest felt

- **Did:** D-033, in the arena only. A ring closes on whoever is about to strike you, and one on you when it is time to answer. The same move again takes more breath each time; another element a little less; answering a blow gives breath back. In the ice, your own Fire motion melts it and your own Water motion bends it off and throws it at the nearest enemy, with targeting on or off, online too; bots do the same, as often as their skill allows.
- **Verified:** `qa/training.js 18` (new: the ring is up exactly while a blow is being made; breath; out of the ice by simulated thumb), `qa/stories.js states`, unit. The arena's own work in a five-way fight: 1.47 ms a frame, 1.43 before, side by side on this machine.
- **Moves leave the hand.** Every arena move used to start at a fixed point 0.4 m in front of the chest. It now starts at the palm. Water with no pond or puddle near is poured from a gourd at the hip (`src/training/Flask.js`), and the whip is one rope: gourd (or pond), hand, target. Checked in `qa/stories.js hands`.
- **Checked and not so:** that the bots' old glow stayed lit for nothing. It never did; it was only small.
- **Not verified:** a phone: `playtests/PLAYTEST_04.md`. How much weaker Freeze is now against Fire and Water (phase 4's tables).
- **Left:** phase 2, the Cistern flock with these controls, after the playtest.

## 2026-12-23 · Duels online

- **Did:** D-031. Two players by a room code or link, best of three, each with one to four elements (`Versus.js`, `Lobby.js`, `net/Link.js`). A small server for Cloudflare's free plan that stops opening rooms at 70% of the daily limits, and the same server on plain Node (`server/`). Any mix of elements also works in Setup, for the bots and in Lessons.
- **Verified:** `qa/online.js` (new): two browsers play a whole match through the Node server, with nothing added and with a line 120 ms slow; the referee's rules by the clock in unit; the server itself also under Cloudflare's own runtime (`wrangler dev`). `qa/training.js`, `qa/stories.js`, smoke.
- **Found by the probe:** a socket closed the ordinary way was taken for goodbye, so a dropped line never came back.
- **Found by CI on this PR:** a friend's link asked whether the server was open before joining, and a phone still loading could miss the answer: it joins at once now. A dive ended in mid-air when a blow's stopped moment was followed by a slow frame: each fall was measured against the wrong frame. That was Falling Gale, and Inferno. A thrown stone that struck a wall between two frames had lost its speed before anyone looked, and did nothing: it counts as it was before (`Hands.js`). On a slow line, a shot the other player sent back was already forgotten by whoever threw it: it is remembered for 4 s now (`NET.recall`). So is word of it that comes before the slower of two phones has thrown it. The practice partner mended by the clock on the wall, so on a slow phone faster than you could hurt it: by game time now. In "Catch it" the simulated thumb took its own stone for the partner's. The duel by hand looked for the rival before the camera had turned, and sometimes pressed off the screen (`qa/training.js` 2). The lessons' simulated thumb was slower than any finger at ten frames a second. The arena's probe runs in two halves.
- **Open:** once on CI a beaten duelist was gone instead of kneeling; not seen in 23 duels here. The probe now says where they were.
- **Not verified:** two real phones on mobile data; the server on a real Cloudflare account; fairness of one element against four.
- **Left:** deploy it and put its address in `src/data/net.js`. Quick match would need a server that checks.

## 2026-12-23 · Battle audit; creatures warn, take turns and show a blow

- **Did:** a battle audit of the default branch at `041aea9` (`AUDIT_BATTLE_2026-12.md`: 13 gaps ranked, the roadblocks and their other paths). D-032 for the story's fights: every animal has its own body material, so its tell and a hit show at last (only Wielders did); hounds crouch before a lunge; attack tokens, at most two blows at the hero at once; an orange mark at the screen's edge for a blow winding up out of view; a hit flares the element, a kill rings, and a creature struck hard recoils. Numbers in `data/combat.js`; `VITALS` and `JUICE` moved into `src/data/` too. `PLAYTEST_03.md` written. D-029 and D-030 added to the decision index.
- **Verified:** `qa/battle.js` (new, in CI's core group), with the tokens off as the "before"; parse, unit, scenes. Every other probe runs in CI on this branch.
- **Not verified:** a phone: whether the tells read in time, two tokens, the mark.
- **Left:** `creatures.js` §4's flake; WADE and SWIM still in `WaterBodies.js`; a camera that eases toward an attacker behind you (after the playtest).

## 2026-12-23 · Time, cover, ice, and lessons for every element

- **Did:** D-030, all in the Training Arena. Moves take wind-up, rest and breath, for bots too (`Tempo.js`). Whatever falls can be stopped: walls bend into roofs, shots go up to meet it, divers are caught (`Above.js`). Nine things an element does to a body, on the player as on everyone; Freeze really holds (`States.js`). Lessons for all four elements or the one chosen, built from the move lists (`Coach.js`).
- **Verified:** `qa/stories.js` with three new parts (`time`, `above`: all ten falling moves under five kinds of cover, `states`); `qa/training.js`, with the lessons done from first to last by simulated touch six ways (all four, each alone, and without moving); unit; smoke, controls, abilities, movement, ui, creatures. Every new effect filmed. Arena logic 1.06 ms a frame (0.92 before) and 160 draw calls on average (174), side by side on this machine.
- **Found by the probes and the films:** backing up to raise a wall took you out from under it; a falling stone wore a wall twice; a dive could burst in mid-air below 17 frames a second; being held with targeting switched off stopped the game; a dive landing on a wall still folding went through it.
- **Found by CI:** on its slower machines the probe's own tap on the crosshair lasted long enough to be a hold (fixed in the probe; real touches are timed by the finger). `stories above` now says what the faller did when it fails: Falling Gale did no harm in two CI runs, and always does here (explained in the entry above).
- **Not verified:** a phone: the pace, the length of the ice, frame rate. The story to the credits wasn't replayed: nothing outside `src/training/`, its data and its styles changed.
- **Left:** finer characters.

## 2026-12-22 · The arena's moves are matter

- **Did:** D-029. All 64 moves rebuilt as source, travel, impact and aftermath (`Matter.js`, `Stories.js`); moves block and change each other (`Clash.js`); your wall and then another element is a move, and a shot can be answered; the regular controls catch, cut and turn the same things (`Hands.js`); elements grow in a round (`Power.js`). Crosshair: tap for the next enemy, hold for targeting off and on. Also fixed, everywhere: smoke particles showed as torn squares here (the shader compared an interpolated number for equality).
- **Verified:** `qa/stories.js` (new), `qa/training.js`, every other browser probe, the playthrough to the credits, unit, parse, scenes, web build; every move filmed before and after. A free-for-all costs 178 draw calls on average (170 before), 313 at most (302), and 0.84 ms of arena logic a frame (0.51), on this machine.
- **Found by the probes:** a thrown stone or orb lost its harm in slow frames (it is now followed along its path). Three probes were wrong, not the game: an arch wholly broken read as untouched, a bystander took the shot, a timer woke late.
- **Not verified:** a phone: frame rate, feel, balance, and whether a shot can be answered in time.
- **Left:** the bodies: how a caster moves and how someone hit falls.

## 2026-12-22 · The picture

- **Did:** every place redrawn (D-028): blue skies with lit clouds and mountains, glow, sun shafts and a colour grade, ground with paving, ripples and layered rock, flowers in the grass, leafy crowns, jagged pines and ridged bark, weathered walls, brighter nights. Also fixed: at low frame rates the arena misread a circle or a swipe, and took one long frame for a held thumb. That was why the `training` probe failed in CI after PR #9.
- **Verified:** `qa/look.js` (new: every climate's shaders, the glow, where it is dropped); all 33 other browser probes and `qa/training.js`; unit, parse, scenes. `SLOW=10 node qa/training.js 3 4` slows the browser: the old code failed as CI did, the new reads every motion. Draw calls up by about ten. Drawn in software a frame takes 6 to 70% longer than before at the same resolution, which says little about a phone.
- **Not verified:** a phone: frame rate with the new picture (`?bench`), and whether the colours please.
- **Left:** characters, creatures and buildings keep their models.

## 2026-12-22 · Targeting on or off

- **Did:** D-027 decided: one game. The crosshair turns targeting on and off (held: the next enemy); off, the regular controls fight too. The arena's Wielders take a quarter of the regular elements' damage: at full growth the jet ended a duel in a second.
- **Verified:** `qa/training.js` 2: a duel won with the regular controls alone, by simulated touch; the choice is remembered; nobody is locked until touched.
- **Not verified:** the balance between the two ways, for a person.

## 2026-12-22 · The arena after its first playtest

- **Did:** combinations now come from your last move and the next hit, with a banner and a live list of what each motion would make (D-026); the bots fight with your sixteen moves (all four elements, or your one); Rolling Boulder joined the four-element list (swipe up, moving in); twelve Lessons; new looks for every kind of move (ribbons, energy, spikes, body poses). Rushes follow their target. Lock rings no longer pile up from round to round. D-027 proposed: one game, not two.
- **Verified:** `qa/training.js`, all twelve checks, by simulated touch (circle then sideways freezes 16 of 16, however you move for the first); unit, parse, scenes; smoke, creatures, ui, controls. Busiest fight: 292 draw calls, arena logic 0.5 ms a frame on this machine.
- **Not verified:** a phone: frame rate with the new effects, and the combinations under a real thumb.
- **Left:** D-027's answer; if yes, one story fight with these controls.

## 2026-12-22 · The Training Arena

- **Did:** a separate arena for trying controls ([`TRAINING.md`](TRAINING.md), D-025): lock on by touch or a crosshair, four motions for four elements, 64 moves, four holds, six combinations, one element alone, and a switch for whether moving changes the move, with results kept for each way. Computer Wielders, birds, beasts and a golem to fight. Loaded for `scene=training` only.
- **Verified:** `qa/training.js` by simulated touch (a duel won, four birds beaten with Water alone, every attack of all 64 hurts, other scenes have none of it); unit, scenes, parse; smoke, controls, creatures, moves, ui and core for the game being unchanged. Screens looked at in landscape and portrait.
- **Not verified:** how it feels under real thumbs, the bots' difficulty for a person, frame rate on a phone.
- **Left:** play it and answer `TRAINING.md`'s five questions.

## 2026-12-22 · Element controls, on paper

- **Did:** found why water can't beat the birds and measured it; wrote `ELEMENT_CONTROLS.md` (sources, carrying, five gestures, every move for each element, one-thumb combinations, build order) and D-022 to D-024 as proposed. The Emberwall probe now hears a vent's crust form instead of looking for it.
- **Verified:** the measurements (a script's finger in the Cistern fight; sizes at 852×393 and 393×852).
- **Not verified:** all of the design. None of it is built or has been under a thumb.
- **Left:** approval of its §9, then step 1 (Water).

## 2026-12-22 · The overhaul: five acts to the credits, merged with `main` (PR #7)

- **Did:**
  - **Look:** new materials, shaders, water, grass, particles and light; the title scene; models for all kingdoms.
  - **Control:** vault, surf, dash, slam, launch, tide-slide; combos (wave, cyclone, spear, steam, brick, meteor, obsidian).
  - **HUD and sound:** element rings, typed dialogue, guide, pause drawer, settings; a synthesised sound engine.
  - **Story:** the prologue in four beats; the rockslide at the Oruun Gate; Act II clues and lessons; Emberwall, Skyreach, Halcyra, Glass and the Rotunda; epilogue, credits, New Game+, Free Roam.
  - **Fixed:** leaving a chapter midway and coming back no longer starts it over (Thornwick restarted after Saltmere); a raised column always finishes sinking; Veyra is back inside its draw budget.
  - **Also fixed:** the stone in Veyra couldn't be touched while someone stood in front of it (the story could stick there): what the story asks you to touch now comes before a bystander. A swipe that began on the ground at your feet lost Fire, so no dash. The Forge road into Thornwick and the Glass road into Saltmere put you in deep water: both roads now run on dry land. Nothing grows in the training yard any more. Skyreach's three rings hung 4 to 8 m below the line a glide from the dock flies; they are on it now, and the probe flies from the dock.
  - **A stone you pick up again stays whole:** a thrown yard stone (or one pulled from the ground) kept counting down to its crumbling after it was picked up again, so it could vanish from the hand or in mid-throw.
  - **Physics keeps the game's time** (`engine/Physics.js`): cannon stopped stepping early on any frame whose steps took over 1/60 s of real time, so on a slow device thrown things went into slow motion while every timer ran on. The steps are counted by the game now (still at most 6 a frame). A glide now sinks at the same rate at any frame rate (it sank up to three times slower on long frames).
  - **Merge of `main`:** 8 conflicts. Haptics, element shapes, `data/feel.js` and the docs kept whole. The two sound engines became one (D-021). The overhaul's coyote time (0.14 s), jump buffer (0.12 s), climb reach (2.6 m) and yank (2000 px/s) moved into `data/feel.js`.
  - **CI:** pinned to 24.04; every probe runs, in five parallel groups (`qa/run.sh`), and one failing hides none of the others. Checks that waited a fixed number of real seconds now wait in game time.
- **Verified:** `parsecheck`, scenes, `unit.mjs`; the browser probes (results on PR #7). `qa/playthrough.js` passes, New Game to the credits on one save, with both sets of choices.
- **Not verified:** sound, haptics, feel and frame rate on a phone. Nobody has played Acts III to V by hand. Elemental-Editor's tests against the changed `scene/schema.js`.
- **Left:** see STATUS. The playthrough credits eight drills it can't do by hand (it lists them); each has its own probe.

## 2026-12-13 · Director pass, phase `feel`: CI, sound, haptics, element shapes, feel cards

- **Did:** Top-10 items 1, 2, 4, 6 and 7, plus the feel cards.
  - **CI:** pinned the runner to Ubuntu 24.04, because Playwright 1.56 refuses 26.04. Added a step that runs the 13 probes CI never ran.
  - **Debug readout:** now shown only with `?debug` or `?bench`.
  - **Sound (D-018):** synthesised Web Audio in `src/art/Sound.js`, tuned in `src/data/sound.js`, with one family per element. Impacts are pitched by mass, and sounds are panned and faded with distance. Loops for fire, stream, wind, glide and the hold ring; a bed per kingdom; ducking under dialogue; a chime as the music hook; iOS unlock on the first touch.
  - **Haptics (D-019):** `src/art/Haptics.js` uses the Capacitor plugin on the app and `navigator.vibrate` elsewhere, with `?nohaptics` to turn it off.
  - **Second cue (D-020):** the hold ring is cut in each element's pattern and carries a glyph, also shown in the element badge (`src/data/cues.js`).
  - **Tuning moved:** movement, camera, touch, flick and aim-assist numbers moved from their modules into `src/data/feel.js`, unchanged.
  - **Feel cards:** `docs/FEEL.md` has 34 of them, one per verb.
  - **Device card:** `docs/playtests/PLAYTEST_02.md`.
- **Verified:**
  - `parsecheck`, 17 scenes, `unit.mjs` (new checks: heavier lands lower, loudness, falloff, pulse lengths, every element's shape distinct, Earth and Fire closing from 0.186 to 0.132 OKLab for a deuteranope, D-008's 10° unchanged) and the web build.
  - On CI (ubuntu-24.04), Install Playwright Chromium passed for the first time since 2026-10-10.
  - New probe sections: `qa/juice.js` §6–7 (sound unlock, one-shots, far sounds silent, loops, ducking, haptics counted) and `qa/elementfx.js` §6 (ring and badge shapes).
  - **CI:** all 26 browser probes passed on ubuntu-24.04, the new sections included. That is the first fully green browser run since October. Two older checks failed once each in a parallel run of the same commit and passed in the other: `creatures.js` §4 (the last hound died before it could flee) and `ruin.js` (the catch-and-throw-back hurt). Both are timing-sensitive physics, flaky, not caused by this work. `ruin.js` is now fixed at the cause: it measured all health lost in the 600 ms after the catch, while the other Stonebound kept throwing and striking. It now checks that the stone had not struck before the touch and that the catch took it (the game marks a caught stone so its hit can never land), and reports the health lost with each hurt's cause.
  - **Not verified:** anything about how it sounds or feels, `?bench` on the phone, and haptics on a device. `@capacitor/haptics` ^8.0.2 added to `package.json` at Caleb's yes (matches core 8; 9.x needs core 9). No native project is committed here, so `npx cap sync` runs on the Mac.
- **Left:**
  - Device stop (`PLAYTEST_02.md`).
  - Then the rest of §3.3: hero animation, impact juice per verb, the camera, lighting and colour.
  - Then top-10 items 5 (Saltmere stones probe), 8, 9 and 10.
  - Debt found: WADE/SWIM and JUICE tuning still live beside their code; no probes for yank-to-orb, catching a thrown stone, a door tapped at range or turning the camera.
  - Make `creatures.js` §4 deterministic (flaky on CI).

## 2026-12-12 · Director pass, phase `audit`: the December audit

- **Did:** Wrote `docs/AUDIT_2026-12.md` in the October format: each October item's status (S1, S2, T4 done; T5 fixed in #2; S3 partly; the rest open), every player verb with its probe and whether CI runs it (no feel cards yet), the story beat by beat against `STORY.md`, a first pass at what can break (one P0 risk: Saltmere's breach stones lost to the sea), what looks or sounds cheap in the first 60 s (always-on debug readout, no sound, no haptics, Earth and Fire hard to tell apart for colour-blind players), and a top 10 ranked by impact over cost. Wrote `docs/playtests/PLAYTEST_01.md` for the device stop. Refreshed `CHECKLIST.md` (five built Phase 2 items ticked, two superseded items closed, the "no bar" line corrected, a director-pass section) and `STATUS.md`.
- **Verified:** Static suite green (`parsecheck`, 17 scenes, `unit.mjs` 30 ok, web build). Colour distances computed (CIE76 with Machado deuteranopia/protanopia matrices). Everything else is by reading the code and data, cited by file and line. **Not verified:** no browser probe ran and no screenshot was rendered (headless Chromium couldn't be installed here; CI's browser step has been red since 2026-10-10); §5 leans on the 2026-10-02 screenshots in `docs/assets/`.
- **Left:** Device stop: Caleb plays with the audit open, runs `?bench`, and agrees the top 10. Then phase `feel`.

## 2026-12-12 · Director pass, phase `decide`: the decision log

- **Did:** Added `docs/DESIGN_DECISIONS.md`: the D-### template, the nine lenses, and D-001 to D-016 written retroactively from the docs, commits and tests (context controls, no buttons or cooldowns with the jump, pause and charm named as exceptions, water's yank, air from the hero, fire that runs away, carrying, aim assist, checkpoint commit, people not meters with the health bar and element rings named as exceptions, Power and Control, element states after the prologue, the charm, Wielders yield, gated roads, the Act III–V cast). D-017 (proposed): this log is the director's devlog, so there's one log, not two. `CLAUDE.md`'s docs table points to the log.
- **Verified:** Static suite green at the start: `parsecheck` OK, `validate-scenes` OK, `unit.mjs` 30 ok, web build 100 files. Browser probes couldn't run (no Chromium download in this session) and have been red in CI since 2026-10-10 (Ubuntu 26.04 runner). Every claim in the log cites a doc, commit or probe; reasons that were never written down are marked as such.
- **Left:** Phase `audit` (next PR). Open question for Caleb: keep D-017, or a separate `DEVLOG.md`.

## 2026-12-12 · Adopt the CLAW repo standard

- **Did:** Added `docs/STATUS.md` (this repo's hand-off), `docs/LOG.md`, the session protocol in `CLAUDE.md` and the `.claude/hooks/docs-check.sh` Stop hook, which stops a session once if it changed files but not these two docs. Moved `swim-halcyra.png` and `swim-verdant.png` from the root to `docs/assets/` (the audit's own fix T5) and `AUDIT_2026-10.md` to `docs/archive/`. Created `main` from `claude/elemental-game-design-os46tu`; this PR targets it.
- **Verified:** The hook was run against a scratch repo: clean tree passes, a code change without docs is stopped with the message, the second stop is let through, work plus docs passes. Links in moved files were checked with grep. The two pictures weren't referenced anywhere.
- **Left:** Default branch switch on GitHub (Caleb).

## Before this log

Last code change: Nov 2, 2026 (aim assist, pause menu, controls workshop). Earlier history is in git log.
