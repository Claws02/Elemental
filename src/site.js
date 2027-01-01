// ============================================================
// SITE: where this game lives, and which business features are on.
//
// MOVING THE GAME: change `home` and nothing else (the old address stays in
// `old`), then run  node qa/biz/stamp.mjs  so the pages' preview tags say the same
// (GitHub does it for you on a branch: .github/workflows/address.yml).
// The server's ORIGINS (server/wrangler.toml) must hold the new address too: docs/GO_LIVE.md in CLAWGames.
// The iPhone app's bundle ID and saved progress don't depend on any of this.
//
// Everything here is public. No secrets.
// ============================================================
export const SITE = {
    game: 'elemental',                     // its name to our own servers: never change it
    name: 'ELEMENTAL',
    save: 'elemental.',                    // what this game's saves start with (core/SaveGame.js, training/Record.js)
    home: 'https://claws02.github.io/Elemental/',
    old: ['https://claws02.github.io/Elemental/'],
    art: 'assets/share/home.jpg',          // the picture on a shared result that has none of its own

    // Each feature's own switch. Payments, ads and moving saves stay off until Caleb says so.
    on: { links: true, share: true, counts: true, move: false, pass: false, ads: false },

    // The counting server (cloudflare/count-worker in CLAWGames). Empty: nothing is counted, sent or kept.
    counts: 'https://claw-count.calebtlawson.workers.dev',

    // The Host Pass (cloudflare/pass-worker and docs/HOST_PASS.md, in CLAWGames). `key` is the public half: it can check a pass, not make one.
    pass: { url: '', key: null, price: '$4.99', paddle: { env: 'sandbox', token: '', price: '' } },

    // Moving saves: is the copy arriving from the old address later than the one here? A story's slot says when it was last
    // saved, so the later one is kept. Everything else (the arena's record, settings) stays if it is here already.
    newer: (key, here, there) => { if (!/^elemental\.save\.\d(\.bak)?$/.test(key)) return false; const at = t => Date.parse(JSON.parse(t).meta.savedAt) || 0; return at(there) > at(here); },
};
