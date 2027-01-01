# Status: Elemental

**Updated:** 2027-01-01 · **State:** Active
**One line:** A high-fantasy, physics-driven mobile action-adventure where you learn to move the elements.

This is the hand-off. Read it first; update it in the same PR as the work (see `CLAUDE.md`, Session protocol). History goes in [`LOG.md`](LOG.md).

## In flight

- **Battle, for up to eight** (D-068): an arena of its own, alone or with friends by a link. Built; waiting on `playtests/PLAYTEST_22.md`. Possible follow-ups: open battles with strangers (needs a list of open rooms and a way to report names), and your sets with two players on one screen.
- **My Movesets** (D-069): eight named sets, two touches to make one, usable in every fight. Built; waiting on `playtests/PLAYTEST_22.md`, question 4.
- **Who is who in a fight** (Jan 1, branch `claude/who-is-who`): each opponent's name on a block of their own colour. Built; not tried on a real phone. Possible follow-up: a name of your own in online duels.
- **Ready for the business side** (Dec 31, branch `claude/business-ready`): one address setting (`src/site.js`), previews, `?play=arena|tournament|duel|two` opens those straight from a link, Share on a duel's, a tournament's, the climb's, a couch match's and the story's end, private player counts, saves that can move house, the Host Pass in online rooms. Payments, ads and the save hand-off ship off; counting is on, and since PR 49 talks to the counting server on Cloudflare (`SITE.counts`). The room server has code for the Host Pass's look (`room.js`, `cup.js`); **it doesn't need uploading until the pass is switched on**. The shared code (`src/biz`, `qa/biz`) is CLAWGames' word for word. Going live, spikes, the pass: `docs/GO_LIVE.md`, `SPIKE_RUNBOOK.md`, `HOST_PASS.md` there. The name ELEMENTAL is also a film's: a trademark check before publicity.

- **A simpler title, and a better controller** (D-066, D-067): three things to press; *Great* over *Jump*, an upright layout, catching by resting. Built; tried only in simulated phones; waiting on `playtests/PLAYTEST_21.md`, question 3.
- **Two players on one screen** (D-064, D-065): two controllers or two phones, the screen split either way. Built; played only by made-up controllers and phones; waiting on `playtests/PLAYTEST_21.md`.
- **Boosts, and an ending that leads on** (D-062, D-063): one of three before every fight; one next match when it is over. Built; waiting on `playtests/PLAYTEST_21.md`, question 5.
- **The tournament** (D-056): eight enter, win two duels and you are in a final of four at once. Against the computer. Built; waiting on `playtests/PLAYTEST_19.md`. With friends, up to eight phones, it is live too (server uploaded Dec 28, `server/README.md`) and played by two browsers on the real site; waiting on two real phones.
- **Coins, cups and rivals** (D-057): a reason to come back, with no battle pass. Built; waiting on `playtests/PLAYTEST_19.md`, question 4.
- **The iPhone app** (D-060, [`IPHONE_APP.md`](IPHONE_APP.md)): the Xcode project, saves iOS can't clear, a way on after a crash. Built and run in Apple's simulator; never on a phone.
- **Your record** (D-059): what you have won, on the title, on the tournament's first screen and on a page of its own. Built; waiting on you.
- **The Climb** (D-058): one life, floor after floor, each a little harder, for as long as you last; it waits for you if you leave. Built; waiting on `playtests/PLAYTEST_19.md`, question 5.
- **The arena's moves in the story, music, faces, and you on the title** (D-052 to D-055): built. Waiting on `playtests/PLAYTEST_18.md`, and on somebody listening: the music has only been measured.
- **The story made to follow** (D-040; PR #26, merged): waiting on a person. The reading behind it: `AUDIT_STORY_2026-12.md`. What comes after, ranked, with future moves: [`MASTER_PLAN.md`](MASTER_PLAN.md).
- **Four phases on the fights, one PR each, the next only after the last is played** (asked for 2026-12-23): 1 what the playtest felt (D-033, built; waiting on `playtests/PLAYTEST_04.md`), 1b the four rides and what skill opens (D-034, built ahead of 2 because it was asked for; waiting on `playtests/PLAYTEST_05.md`), 2 the arena's controls in the Cistern flock, 3 bodies and weight, 4 balance by bots and three proposals to come back for.
- **ELEMENTAL for Roblox, first version** (D-061, `roblox/`, its own code): a ring for six with bots, sixteen moves, reactions, great moves, a taught first minute. Tested on Roblox's own Luau; published in the private test place on 2026-12-27 (version 4 there), and nobody has said yet how it plays. The web arena's tournament stays on the web. Waiting on `playtests/PLAYTEST_20.md`. Its plan: [`../roblox/docs/PLAN.md`](../roblox/docs/PLAN.md).
- **Lightning, ice, lava and crystal** (D-050, arena and duels only): twenty special moves, made by holding the thumb still until it sparks (D-051; there is no button), twelve more combinations, and six moves mended that did not go the way they were swiped. Built; waiting on `playtests/PLAYTEST_17.md`.
- **Your sets and your own fighter, online too** (D-049, arena and duels only): sets and moves chosen and changed in the lobby; a look you make, which the other phone sees. Built; waiting on `playtests/PLAYTEST_15.md`, which needs two phones.
- **Power that fits a round, and seven tricks** (D-046, D-047, arena and duels only): moves scaled by how long they take, rounds of 30 seconds to a minute with both sides growing in them, stones for earth only. Built; waiting on `playtests/PLAYTEST_14.md`.
- **What isn't yours, in your hand** (D-045, arena and duels only): take their shot out of the air, draw a wall on, bring a standing stone down. Built; waiting on `playtests/PLAYTEST_13.md`.
- **The arena's look, moves with volume and weight, great moves that take a while** (D-044, arena and duels only): standing stones at sunset, a floor that lights up under a strong blow, new fire, dust, water and stone. Built; waiting on `playtests/PLAYTEST_12.md`.
- **Great moves** (D-043, arena and duels only; PR #30, merged): one for each element, as big as the arena, led by the thumb; they change the ring, take up fire and water, and can meet. Built; waiting on `playtests/PLAYTEST_11.md`.
- **Your own moves** (D-042, arena and duels only; PR #29, merged): forty more moves, and any stroke does the one you choose; three sets. Built; waiting on `playtests/PLAYTEST_10.md`.
- **The arena's screens** (D-041; PR #28, merged): one screen for the match, a menu of switches, no sandbox. Waiting on `playtests/PLAYTEST_09.md`, question 4.
- **How you swing is how the move is made** (D-038, arena and duels only; PR #27, merged): slow is hard, a flick is quick, long reaches, leaned comes round from that side. Built; waiting on `playtests/PLAYTEST_09.md`.
- **Falling at your own weight, floating with air only** (D-037, arena and duels only; PR #27, merged): waiting on a phone.
- **Eighty moves by direction, swipe down, steering, nine more combinations** (D-036, arena and duels only; PR #21, merged): waiting on `playtests/PLAYTEST_08.md`.
- **Fewer things to draw, and `?bench=arena`** (PR #20, merged): the phone's card is in (2026-12-24, `LOG.md`): 59 to 60 fps, and the ground costs nothing worth having there, so it stays. The picture was held back (1.2×, level 2 then 1) with room to spare: next, why, in `engine/Pace.js`.
- **Faster checks, and two faults they had been too slow to see** (branch `claude/pensive-euler-ww8kl8`): see `LOG.md`.
- **No warning rings, and 60 fps held** (D-035, `engine/Pace.js`, PR #18, merged): waiting on `playtests/PLAYTEST_06.md`. Also fixes a rare fight where every computer Wielder stopped dead (since D-034).
- **Online duels have a live server** (D-031, [`TRAINING.md`](TRAINING.md)): `server/` is on Caleb's Cloudflare since Dec 23 at `https://elemental-online.calebtlawson.workers.dev`, and `src/data/net.js` points at it (branch `claude/duels-server-live`). Next: two phones, one on Wi-Fi and one on mobile data.
- **Story fights you can read** (D-032, battle PR): creatures warn before they strike, take turns, and show a blow. Waiting on a phone: `playtests/PLAYTEST_03.md`. The audit behind it: `AUDIT_BATTLE_2026-12.md`.
- **Fight controls are on trial in the Training Arena** ([`TRAINING.md`](TRAINING.md)). First phone playtest: moving changes the move, yes (D-026). Combinations, the bots' moves, the looks and the Lessons were redone after it and wait for a second. The game's own controls are unchanged; Water still can't hit flyers there.
- **The arena's moves were rebuilt as matter** (D-029): each has a source, a flight, a hit and what it leaves; moves block and change each other; your wall and then another element is a move; the regular controls catch, cut and turn the same things; elements grow in a round. Waiting on a phone.
- **Moves take time, what falls can be stopped, and elements take hold of bodies** (D-030); Lessons for whichever element is chosen. In the arena only. Waiting on a phone.
- **The picture was redrawn everywhere** (D-028, `engine/Post.js`, `engine/Kit.js`). Waiting on a phone: `?bench` first, then the colours.
- The overhaul and the whole story to the credits (PR #7) are merged into the default branch and live on Pages.
- Phase `feel` (PR #6, merged) is waiting on a device playtest: `docs/playtests/PLAYTEST_02.md`. Its numbers for coyote time, jump buffer, climb reach and yank changed in PR #7.

## Next up (ranked)

0. After PLAYTEST_18: story fights balanced for the new moves (creature health, `FIELD.boss`).
1. Play it on the iPhone 15, prologue to credits, and run `?bench`: nothing since December has been felt on a device.
2. Run Elemental-Editor's tests against this `scene/schema.js` before bumping its submodule.
3. Put `qa/playthrough.js` in CI (it passes; about 6 minutes).
4. Screenshots of Acts III to V, looked at for clipping and camera trouble.
5. Decide D-021 (one sound engine) after listening on the phone.
6. "What we know": a page in the pause drawer from the clue flags (`MASTER_PLAN.md`, item 5).

## Later / ideas

- `docs/GROWTH_AND_COMBAT.md` is a proposal, not a decision.
- After duels online: quick match (needs a server that checks), then battle royale.

## Waiting on Caleb

- Play `playtests/PLAYTEST_22.md` (10 min, better with a friend): the battle, and your own movesets.
- Play `playtests/PLAYTEST_20.md` (10 min): the Roblox version. Then say yes or no to uploading its own sounds, and choose its name and place there.
- Play `playtests/PLAYTEST_18.md` (15 min, sound on): the new story. This one before the others.
- Play `playtests/PLAYTEST_17.md` (5 min): the spark.
- Play `playtests/PLAYTEST_11.md` (5 min): the great moves.
- Play `playtests/PLAYTEST_10.md` (5 min): your own moves.
- Play `playtests/PLAYTEST_09.md` (6 min): how you swing.
- Play `playtests/PLAYTEST_08.md` (5 min): the new moves.
- `playtests/PLAYTEST_07.md`, questions 2 to 5 (the card is in).
- Play `playtests/PLAYTEST_06.md` (5 min): reading the opponent without rings, and the frame rate.
- Play `playtests/PLAYTEST_03.md` (15 min): the creature arena and one story fight.
- Play `playtests/PLAYTEST_04.md` (5 min): warnings, spam, the ice.
- Play `playtests/PLAYTEST_05.md` (5 min): the four rides.
- Training Arena, third look: an element → Lessons, then a Duel. Is the pace right, and two seconds of ice? Then hold the crosshair and fight with targeting off. `TRAINING.md` has eight questions.
- Switch the GitHub default branch to `main` once this PR merges (Settings > General > Default branch).
- Build the first town in the editor on the iPad and press Save for Claude.
- Play the current build with `docs/AUDIT_2026-12.md` open, run `?bench`, and agree or reorder its top 10 (`docs/playtests/PLAYTEST_01.md`).
- Decide D-017 (devlog is `docs/LOG.md`, not a new `DEVLOG.md`).

## Known issues

- The browser probes depend on machine speed: wait in game time (`__W`), never real seconds. They run near 60 steps a second (`qa/thin.js`); `THIN=0` shows the game at about 10.

## Read more

- [`CHECKLIST.md`](CHECKLIST.md) (master checklist), [`ROADMAP.md`](ROADMAP.md), [`DESIGN_BRIEF.md`](DESIGN_BRIEF.md).
