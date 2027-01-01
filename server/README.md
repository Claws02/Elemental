# The online server: duels, tournaments and battles with friends

A small referee: it pairs two players by a room code, keeps the picks hidden, keeps the score, and passes messages between the two phones. Each phone runs the fight. It runs on Cloudflare's free plan, or on any machine with Node 22.

## Live (since Dec 23, 2026)

`https://elemental-online.calebtlawson.workers.dev`, in Caleb's Cloudflare account (the same account as the CLAWGames relay). It was uploaded through the Cloudflare connector from this folder on branch `claude/elemental-game-design-os46tu`, not linked to GitHub, so a change here needs a new upload: ask Claude, or `cd server && npx wrangler@4 deploy`. `src/data/net.js` points at it. CLAWGames' daily `live` CI job checks that `/status` answers open.

## What is live

Uploaded Jan 1, 2027, at Caleb's yes, from branch `claude/eight-in-the-ring-20270101`: `worker.js`, `rules.js`, `room.js`, `cup.js`, `fray.js`, letter for letter (checked before the upload). New: battles for up to eight (`fray.js`), so `/status` says `battle: true`; and a room carries its host's look (written Dec 31, off in the game). The same Worker, Durable Objects and settings, no migration. The version to go back to is `70406814`.

Before that:

Uploaded Dec 28, 2026, from the default branch at `4d0a1f0`: `worker.js`, `cup.js`, `room.js`, `rules.js`, letter for letter. Duels, and tournaments with friends: `/status` says `cup: true`. The same Worker, Durable Objects and settings as before, no migration. An upload breaks the line of any duel open at that moment; both phones take it up again by themselves. The version before it (Dec 23, duels only) is still in Cloudflare's list of versions to go back to: `720c5eda`.

## Put it on Cloudflare (works from a phone)

1. Make an account at **dash.cloudflare.com/sign-up**. Choose the **Free** plan for Workers. As long as you stay on it, going over a limit stops the service; it doesn't bill you.
2. In the dashboard: **Workers & Pages → Create application → GitHub**, and let it see this repository.
3. Choose `Elemental`. Set:
   - **Name:** `elemental-online` (it must match `wrangler.toml`, or the build fails)
   - **Production branch:** the branch the game is published from
   - **Root directory** (called *Path* on some screens, under Advanced settings): `server`
   - **Build command:** empty. **Deploy command:** `npx wrangler deploy`
4. **Save and Deploy.** You get an address like `https://elemental-online.NAME.workers.dev`. Open it with `/status` on the end: it should say `{"open":true,…}`.
5. Put that address in `src/data/net.js` as `url`, without a slash at the end. It isn't a secret.

On a computer instead: `cd server && npx wrangler@4 login && npx wrangler@4 deploy`.

If you publish the game from another address, add it to `ORIGINS` in `wrangler.toml`: the server answers only to the places listed there.

## The cap

`CAP` in `src/rules.js` counts what each day has used and stops **new** rooms at 70% of the free plan's daily limits (100,000 requests, 13,000 GB-s; midnight UTC resets it). Duels under way finish. Players see "That's all the online duels for today", and the bots still work. What runs out first is time with a room open: 9,000 GB-s is 19.5 hours of it a day, all rooms added up. That is about 115 tournaments of ten minutes, with up to eight people in each, or about 230 duels of five. How many play at once doesn't matter, only the day's total. `/status` shows today's use.

It is a careful count. Cloudflare doesn't charge for a room that waits between messages, and ours does: on Dec 28 a whole tournament and a long duel between two browsers came to 0.9 GB-s by Cloudflare's own measure, and 1,800 messages.

The day's allowance is the whole account's: CLAWGames' relay, StudioR and anything else there use the same 100,000 requests. Past it, on the free plan, things fail until midnight UTC; nothing is billed. The game itself is on GitHub Pages, free for a public repository, with a soft limit of 100 GB a month: about 90,000 first visits, at 1.1 MB each. Playing alone uses no server at all.

If you ever move to a paid plan, the cap still holds until you raise those numbers.

## Move to another host

Nothing here needs Cloudflare. On any machine with Node 22: `PORT=8150 ORIGINS=https://claws02.github.io node server/node.mjs` (no packages to install), behind something that gives it `https://`. Then change `url` in `src/data/net.js`. That's the whole move. This host has no cap unless you set one: `ROOMS=200` stops at 200 rooms a day.

## What is where

| File | What |
|---|---|
| `src/rules.js` | the match's rules, limits per player, the daily cap |
| `src/room.js` | a duel's referee; knows nothing of sockets or Cloudflare |
| `src/cup.js` | a tournament's referee (D-056): the same file as `src/net/Cup.js`, letter for letter (`qa/unit.mjs` checks). Change that one, and copy it here |
| `src/worker.js`, `wrangler.toml` | the Cloudflare host: a Durable Object for each room, and one that counts |
| `node.mjs` | the plain Node host; also what `qa/online.js` and `qa/friends.js` play against |

It doesn't stop cheating: each phone reports its own defeat. That is fine between friends. Playing strangers needs more (D-031).
