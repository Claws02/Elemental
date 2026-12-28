# The online server: duels, and tournaments with friends

A small referee: it pairs two players by a room code, keeps the picks hidden, keeps the score, and passes messages between the two phones. Each phone runs the fight. It runs on Cloudflare's free plan, or on any machine with Node 22.

## Live (Dec 23, 2026)

`https://elemental-online.calebtlawson.workers.dev`, in Caleb's Cloudflare account (the same account as the CLAWGames relay). It was uploaded through the Cloudflare connector from this folder on branch `claude/elemental-game-design-os46tu`, not linked to GitHub, so a change here needs a new upload: ask Claude, or `cd server && npx wrangler@4 deploy`. `src/data/net.js` points at it. CLAWGames' daily `live` CI job checks that `/status` answers open.

## Tournaments with friends need the next upload

What is live since Dec 23 knows duels only, and says so: `/status` there has no `cup`, and the game then tells people that tournaments with friends open soon. Uploading `src/` as it is now adds them: `cup.js`, and small changes to `worker.js` and `room.js`. Nothing else changes: the same Worker, the same two Durable Objects, no migration, no new settings, the same daily cap, the free plan. An upload breaks the line of any duel open at that moment; both phones take it up again by themselves (`net/Link.js`). Games from before play duels as they did.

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

`CAP` in `src/rules.js` counts what each day has used and stops **new** rooms at 70% of the free plan's daily limits (100,000 requests, 13,000 GB-s; midnight UTC resets it). Duels under way finish. Players see "That's all the online duels for today", and the bots still work. By our estimate that is around 15 hours of duels a day. `/status` shows today's use.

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
