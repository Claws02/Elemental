// ============================================================
// The online duel on any computer with Node 18 or later: node server/node.mjs
// ============================================================
//
// The same rooms as on Cloudflare (src/room.js), without Cloudflare: for the day
// the game outgrows the free plan, and for the tests. No packages: the little of
// WebSocket it needs is here. Behind https in the open (a host's own, or a proxy).
//
//   PORT (8150)   ORIGINS (comma separated; "*": any)   ROOMS a day (no cap by default)
// ============================================================
import http from 'node:http';
import { createHash, randomUUID } from 'node:crypto';
import { Cup } from './src/cup.js';
import { Fray } from './src/fray.js';
import { Meter, Room } from './src/room.js';
import { LIMIT, RULES, isCode, kindOf, newCode } from './src/rules.js';

const PORT = +(process.env.PORT || 8150), ORIGINS = (process.env.ORIGINS || 'https://claws02.github.io').split(',').map(s => s.trim()), MOST = +(process.env.ROOMS || Infinity);
const rooms = new Map();
let day = '', opened = 0;
const today = () => { const d = new Date().toISOString().slice(0, 10); if (d !== day) { day = d; opened = 0; } return opened; };
const from = req => { const o = req.headers.origin || ''; return ORIGINS.includes('*') || ORIGINS.includes(o) ? o || '*' : null; };

const server = http.createServer((req, res) => {
    const origin = from(req), url = new URL(req.url, 'http://x'), path = url.pathname;
    const say = (status, body) => { res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store', ...(origin ? { 'access-control-allow-origin': origin } : {}) }); res.end(JSON.stringify(body)); };
    if (!origin) return say(403, { error: 'not from here' });
    if (path === '/status') return say(200, { open: today() < MOST, used: MOST === Infinity ? 0 : today() / MOST, cup: true, battle: true });
    if (path === '/new' && req.method === 'POST') {
        if (today() >= MOST) return say(503, { full: true });
        let code; do code = newCode(); while (rooms.has(code));
        const kind = kindOf(url.searchParams), socks = [], room = new ({ duel: Room, cup: Cup, battle: Fray })[kind]((s, m) => socks[s]?.send(JSON.stringify(m)));
        rooms.set(code, { room, socks, kind });
        setTimeout(() => { socks.forEach(s => s?.close(4001, 'time is up')); rooms.delete(code); }, RULES.life * 1000).unref();
        opened++;
        return say(200, { code });
    }
    say(404, { error: 'nothing here' });
});

server.on('upgrade', (req, socket) => {
    const url = new URL(req.url, 'http://x'), code = url.pathname.match(/^\/room\/([A-Z0-9]+)$/)?.[1], key = req.headers['sec-websocket-key'];
    socket.on('error', () => socket.destroy());
    if (!from(req) || !key || !code) return socket.end('HTTP/1.1 403 Forbidden\r\n\r\n');
    socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64')}\r\n\r\n`);
    socket.setNoDelay(true);
    const at = isCode(code) && rooms.get(code), ws = wrap(socket);
    if (!at) return ws.close(4004, 'no such room');
    if (+url.searchParams.get('v') !== RULES.v) return ws.close(4010, 'another version');
    const { room, socks } = at, token = url.searchParams.get('t'), kind = kindOf(url.searchParams);
    if (kind !== at.kind) return ws.close(kind === 'duel' ? 4010 : 4011, `a ${at.kind}`);
    const seat = room.place(token);
    if (seat < 0) return ws.close(4009, 'full');
    const was = socks[seat], meter = new Meter(LIMIT);
    socks[seat] = ws;
    was?.close(4002, 'came back elsewhere');
    room.join(token, Date.now(), randomUUID());
    ws.onmessage = text => {
        if (socks[seat] !== ws) return;
        if (text.length > LIMIT.bytes || !meter.take(Date.now())) return ws.close(1008, 'too much');
        let m; try { m = JSON.parse(text); } catch (e) { return ws.close(1007, 'not JSON'); }
        room.message(seat, m, Date.now());
        if (m?.k === 'bye') ws.close(1000, 'bye');
    };
    ws.onclose = () => { if (socks[seat] === ws) { socks[seat] = null; room.leave(seat, Date.now()); } };
});

// A socket's frames (RFC 6455): whole text messages only, which is all the game sends.
function wrap(socket) {
    let buf = Buffer.alloc(0), shut = false;
    const frame = (op, data) => { const n = data.length, head = n < 126 ? Buffer.from([0x80 | op, n]) : Buffer.from([0x80 | op, 126, n >> 8, n & 255]); if (!socket.destroyed) socket.write(Buffer.concat([head, data])); };
    const ws = {
        send: s => { if (!shut) frame(1, Buffer.from(s)); },
        close(code = 1000, why = '') { if (shut) return; shut = true; const b = Buffer.alloc(2 + Buffer.byteLength(why)); b.writeUInt16BE(code); b.write(why, 2); frame(8, b); socket.end(); setTimeout(() => socket.destroy(), 1000).unref(); ws.onclose?.(); },
    };
    socket.on('data', d => {
        buf = Buffer.concat([buf, d]);
        while (!shut && buf.length >= 2) {
            const op = buf[0] & 15, n7 = buf[1] & 127, head = n7 === 126 ? 4 : 2;
            if (!(buf[1] & 128) || n7 === 127 || !(buf[0] & 128)) return ws.close(1009, 'too much');
            if (buf.length < head) return;
            const n = n7 === 126 ? buf.readUInt16BE(2) : n7;
            if (buf.length < head + 4 + n) return;
            const mask = buf.subarray(head, head + 4), data = Buffer.from(buf.subarray(head + 4, head + 4 + n));
            for (let i = 0; i < n; i++) data[i] ^= mask[i & 3];
            buf = buf.subarray(head + 4 + n);
            if (op === 1) ws.onmessage?.(data.toString()); else if (op === 8) ws.close(1000); else if (op === 9) frame(10, data);
        }
    });
    socket.on('close', () => { if (!shut) { shut = true; ws.onclose?.(); } });
    return ws;
}

server.listen(PORT, () => console.log(`elemental online: http://localhost:${PORT}`));
