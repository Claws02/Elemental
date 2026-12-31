// Online duels: where the server is, and how often the two phones talk. The server's own numbers: server/src/rules.js.
import { SITE } from '../site.js';
export const NET = {
    /**
     * The server's address, without a slash at the end: 'https://elemental-online.NAME.workers.dev'. Empty: online is not set up.
     * To move off Cloudflare, run server/node.mjs somewhere and put that address here.
     */
    url: 'https://elemental-online.calebtlawson.workers.dev',   // live on Caleb's Cloudflare since Dec 23 (server/README.md)
    web: SITE.home,                                             // where a friend's link goes when the room was made in the app
    v: 1,                       // the protocol; the server refuses another
    code: /^[BCDFGHJKMNPQRSTVWXYZ2-9]{5}$/,
    send: 1 / 12, idle: 1 / 3,  // s between words on where you are: moving · standing still
    bend: 0.08,                 // s between words on where a thumb leads what it threw
    behind: 0.1,                // s: the other is shown as they were this long ago, so their steps can be smoothed
    recall: 4,                  // s a shot of ours is remembered once it has gone, and word that they turned one before it has left our hand: it can come that late, or that soon
    snap: 2.5,                  // m out of place: put right at once, not walked there
    top: 40,                    // m/s: no faster than this toward where they are
    again: [0.5, 1, 2, 4, 6, 6],// s before each try to come back, after the line drops
};
/** The duel: the server has the same (qa/unit.mjs). */
export const DUEL = { wins: 2, round: 150, silent: 8, gone: 20, pick: 60, apart: 5.5, count: 3, after: 2.6,
    dress: 240, warn: 20 };           // s: `pick` is since their last change, and this is all there is, moves and looks and all; from here on it is counted down for them. (The phone that waits counts it: the server only knows that `pick` has gone by.)
