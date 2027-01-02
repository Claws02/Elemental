// The live server, as a phone meets it: what it says, a battle for two, a duel, a tournament, and a code of the wrong kind.
const U = 'https://elemental-online.calebtlawson.workers.dev', H = { origin: 'https://claws02.github.io' }, js = JSON.stringify, wait = ms => new Promise(r => setTimeout(r, ms));
const st = await (await fetch(U + '/status', { headers: H })).json(); console.log('  ok   status', js(st));
const make = async q => (await (await fetch(U + '/new' + q, { method: 'POST', headers: H })).json()).code;
const sit = async (code, q) => { const p = { got: [], shut: 0 }; p.ws = new WebSocket(`${U.replace('http', 'ws')}/room/${code}?v=${process.argv[2]}${q}`, { headers: H }); p.ws.onmessage = e => p.got.push(JSON.parse(e.data)); p.ws.onclose = e => { p.shut = e.code; }; await new Promise(r => { p.ws.onopen = r; p.ws.onerror = r; }); await wait(500); p.say = m => p.ws.send(js(m)); p.last = k => p.got.filter(m => m.k === k).at(-1); return p; };
const b = await make('?battle=1'), a1 = await sit(b, '&battle=1'), a2 = await sit(b, '&battle=1'); a1.say({ k: 'pick', name: 'One', els: ['fire'] }); a2.say({ k: 'pick', name: 'Two', els: ['water'] }); await wait(400); a1.say({ k: 'start', skill: 'easy', twist: 'open' }); await wait(3800);
a2.say({ m: [[1, 0, 'q']] }); a2.say({ k: 'down', n: 1, seat: 1, by: 0, help: [] }); await wait(600); const S = a1.last('fray');
const ok = (c, m) => console.log(c ? '  ok  ' : '  FAIL', m);
ok(st.battle && st.cup && st.open && S?.phase === 'fight' && S.seats.filter(p => p.bot).length === 6 && S.seats[0].score === 1 && a1.got.some(m => m.m && m.s === 1), `a battle for two and six of the computer's, a fall counted, words passed on (${js(S?.seats.map(p => [p.name, p.bot, p.score]))})`);
const w = await sit(b, ''), w2 = await sit(b, '&cup=1'); ok(w.shut === 4010 && w2.shut === 4011, `the wrong kind is told so (${w.shut}, ${w2.shut})`);
const d = await make(''), d1 = await sit(d, ''), d2 = await sit(d, ''); ok(d1.last('seat')?.seat === 0 && d2.last('seat')?.seat === 1, 'a duel as before');
const c = await make('?cup=1'), c1 = await sit(c, '&cup=1'); ok(c1.last('cup')?.phase === 'lobby', 'a tournament as before');
for (const p of [a1, a2, d1, d2, c1]) { p.say({ k: 'bye' }); p.ws.close(); } await wait(300); process.exit(0);
