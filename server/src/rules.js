// What an online duel is made of. The game has the same numbers in src/data/net.js; qa/unit.mjs checks that they agree.
export const RULES = {
    v: 1,                       // the protocol: both sides must have the same
    wins: 2,                    // best of three
    round: 150,                 // s: then whoever has more health left takes the round
    silent: 8,                  // s without a word in a fight before the other may claim the round
    gone: 20,                   // s disconnected before the other may claim the match
    pick: 60,                   // s to choose elements before the other may claim the match
    life: 40 * 60,              // s: no room lives longer, whatever happens in it
};
/** What one player may send. Over it, they are cut off. */
export const LIMIT = { bytes: 1500, perSec: 40, burst: 90 };

/**
 * The cap. Cloudflare's free plan allows 100,000 requests and 13,000 GB-s a day over the WHOLE account, and refuses the rest
 * with an error (it never bills). We stop opening rooms well before, so matches already going can finish.
 * 20 incoming socket messages count as one request; a room in memory is 128 MB (0.128 GB).
 */
export const CAP = { requests: 70000, gbs: 9000, rooms: 1500 };
export const cost = (msgs, secs, extra = 0) => ({ requests: msgs / 20 + extra, gbs: secs * 0.128 });
export const over = (used, cap = CAP) => used.requests >= cap.requests || used.gbs >= cap.gbs || used.rooms >= cap.rooms;
export const share = (used, cap = CAP) => Math.min(1, Math.max(used.requests / cap.requests, used.gbs / cap.gbs, used.rooms / cap.rooms));

/** What sort of room somebody asks for, from the address. */
export const kindOf = q => q.has('battle') ? 'battle' : q.has('cup') ? 'cup' : 'duel';

// No I, L, O, 0, 1: read out loud, or typed from a photo, they get mixed up. No vowels: no words.
const LETTERS = 'BCDFGHJKMNPQRSTVWXYZ23456789';
export const isCode = s => typeof s === 'string' && new RegExp(`^[${LETTERS}]{5}$`).test(s);
export const newCode = () => [...crypto.getRandomValues(new Uint32Array(5))].map(n => LETTERS[n % LETTERS.length]).join('');
