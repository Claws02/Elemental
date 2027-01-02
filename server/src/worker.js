// ============================================================
// The online duel on Cloudflare: a Worker, one Durable Object a room, and one that counts
// ============================================================
//
//   GET  /status       { open, used, cup, battle }    is there room today, how much of the day's cap is used (0..1), and that there are tournaments and battles here
//   POST /new          { code } | 503 full    a room, if the cap allows: a duel's (room.js), with ?cup=1 a tournament's (cup.js), with ?battle=1 a battle's (fray.js)
//   GET  /room/CODE    a WebSocket            ?v=1, ?cup=1 or ?battle=1 for one of those, and ?t=TOKEN to come back to a seat
//
// The cap (rules.js CAP) is ours, and lower than Cloudflare's: at the end of it
// no new rooms open until 00:00 UTC. The same rooms run on any computer: ../node.mjs.
// ============================================================
import { DurableObject } from 'cloudflare:workers';
import { Cup } from './cup.js';
import { Fray } from './fray.js';
import { Meter, Room } from './room.js';
import { LIMIT, RULES, cost, isCode, kindOf, newCode, over, share } from './rules.js';

const REFEREE = { duel: Room, cup: Cup, battle: Fray };

const allowed = (req, env) => { const o = req.headers.get('Origin') || ''; return (env.ORIGINS || '').split(',').map(s => s.trim()).includes(o) ? o : null; };
const json = (body, status, origin) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...(origin ? { 'access-control-allow-origin': origin, vary: 'Origin' } : {}) } });

export default {
    async fetch(req, env) {
        const url = new URL(req.url), origin = allowed(req, env);
        if (!origin) return json({ error: 'not from here' }, 403);
        if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: { 'access-control-allow-origin': origin, 'access-control-allow-methods': 'GET, POST', vary: 'Origin' } });
        const count = env.COUNT.get(env.COUNT.idFromName('count'));
        if (url.pathname === '/status') return json({ ...await count.status(), cup: true, battle: true }, 200, origin);
        if (url.pathname === '/new' && req.method === 'POST') {
            if (!await count.open()) return json({ full: true }, 503, origin);
            for (let i = 0; i < 5; i++) { const code = newCode(); if (await env.ROOM.get(env.ROOM.idFromName(code)).open(kindOf(url.searchParams))) return json({ code }, 200, origin); }
            return json({ error: 'try again' }, 500, origin);
        }
        const code = url.pathname.match(/^\/room\/([A-Z0-9]+)$/)?.[1];
        if (code && req.headers.get('Upgrade') === 'websocket') return isCode(code) ? env.ROOM.get(env.ROOM.idFromName(code)).fetch(req) : json({ error: 'no such room' }, 404, origin);
        return json({ error: 'nothing here' }, 404, origin);
    },
};

export class DuelRoom extends DurableObject {
    constructor(ctx, env) {
        super(ctx, env);
        this.meters = new Map(); this.msgs = 0; this.woke = Date.now();
        ctx.blockConcurrencyWhile(async () => { this.opened = await ctx.storage.get('opened') || 0; this.kind = await ctx.storage.get('kind') || 'duel'; this.room = this.make(await ctx.storage.get('room')); });
    }
    make(was) { return new REFEREE[this.kind]((s, m) => this.send(s, m), was); }
    async open(kind = 'duel') {
        if (this.opened) return false;
        this.opened = Date.now();
        this.kind = kind; this.room = this.make();
        await this.ctx.storage.put({ opened: this.opened, kind });
        await this.ctx.storage.setAlarm(this.opened + RULES.life * 1000);
        return true;
    }
    // The room's time is up: everybody out, nothing kept.
    async alarm() {
        await this.report();
        for (const ws of this.ctx.getWebSockets()) try { ws.close(4001, 'time is up'); } catch (e) { /* gone already */ }
        this.opened = 0; this.kind = 'duel'; this.room = this.make();
        await this.ctx.storage.deleteAll();
    }
    send(seat, m) { const s = JSON.stringify(m); for (const ws of this.ctx.getWebSockets(String(seat))) try { ws.send(s); } catch (e) { /* closing */ } }
    keep() { return this.ctx.storage.put('room', this.room.keep()); }

    async fetch(req) {
        const url = new URL(req.url), pair = new WebSocketPair(), [client, ws] = Object.values(pair);
        // Refused through the socket: a browser can't read why a connection was turned down before it opened.
        const no = (code, why) => { ws.accept(); ws.close(code, why); return new Response(null, { status: 101, webSocket: client }); };
        if (!this.opened) return no(4004, 'no such room');
        if (Number(url.searchParams.get('v')) !== RULES.v) return no(4010, 'another version');
        // A game from before there were tournaments doesn't say `cup`: it is told to load again. One that says what it came for is told that the code is for something else.
        const kind = kindOf(url.searchParams); if (kind !== this.kind) return kind === 'duel' ? no(4010, `a ${this.kind}`) : no(4011, `a ${this.kind}`);
        const token = url.searchParams.get('t'), seat = this.room.place(token);
        if (seat < 0) return no(4009, 'full');
        for (const old of this.ctx.getWebSockets(String(seat))) { old.serializeAttachment({ seat, old: true }); old.close(4002, 'came back elsewhere'); }
        this.ctx.acceptWebSocket(ws, [String(seat)]);
        ws.serializeAttachment({ seat });
        this.room.join(token, Date.now(), crypto.randomUUID());
        await this.keep();
        return new Response(null, { status: 101, webSocket: client });
    }
    async webSocketMessage(ws, text) {
        const { seat, old } = ws.deserializeAttachment() || {}, now = Date.now();
        if (old || seat === undefined) return;
        this.msgs++;
        let meter = this.meters.get(seat);
        if (!meter) this.meters.set(seat, meter = new Meter(LIMIT));
        if (typeof text !== 'string' || text.length > LIMIT.bytes || !meter.take(now)) return ws.close(1008, 'too much');
        let m; try { m = JSON.parse(text); } catch (e) { return ws.close(1007, 'not JSON'); }
        const phase = this.room.phase;
        if (this.room.message(seat, m, now)) { await this.keep(); if (this.room.phase !== phase) await this.report(); }
        if (m?.k === 'bye') ws.close(1000, 'bye');
    }
    async webSocketClose(ws) {
        try { ws.close(1000); } catch (e) { /* closed both ways already */ }          // unless it is answered, a phone that hangs up waits for the other end
        const { seat, old } = ws.deserializeAttachment() || {};
        if (old || seat === undefined || this.ctx.getWebSockets(String(seat)).some(q => q !== ws && q.readyState === 1)) return;
        this.room.leave(seat, Date.now());
        await this.keep(); await this.report();
    }
    webSocketError(ws) { return this.webSocketClose(ws); }
    async report() {
        const now = Date.now(), c = cost(this.msgs, (now - this.woke) / 1000, 3);
        this.msgs = 0; this.woke = now;
        await this.env.COUNT.get(this.env.COUNT.idFromName('count')).add(c);
    }
}

/** The day's use, by our own count. */
export class Count extends DurableObject {
    async today() { const day = new Date().toISOString().slice(0, 10), u = await this.ctx.storage.get('used'); return u?.day === day ? u : { day, requests: 0, gbs: 0, rooms: 0 }; }
    async status() { const u = await this.today(); return { open: !over(u), used: +share(u).toFixed(3) }; }
    async open() { const u = await this.today(); if (over(u)) return false; u.rooms++; u.requests += 4; await this.ctx.storage.put('used', u); return true; }
    async add({ requests, gbs }) { const u = await this.today(); u.requests += requests; u.gbs += gbs; await this.ctx.storage.put('used', u); }
}
