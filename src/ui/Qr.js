// ============================================================
// QR — a link as a square a phone's camera can read (D-065)
// ============================================================
//
// Only what a short link needs: bytes, versions 1 to 9, and the level of repair called M (a seventh of it may be hidden).
// Pure: qa/unit.mjs reads the squares back.
// ============================================================

// For each version at level M: [repair bytes in a block, [blocks, data bytes in each], …]
const M = [null, [10, [1, 16]], [16, [1, 28]], [26, [1, 44]], [18, [2, 32]], [24, [2, 43]], [16, [4, 27]], [18, [4, 31]], [22, [2, 38], [2, 39]], [22, [3, 36], [2, 37]]];
const AT = [null, [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46]];
const EXP = [], LOG = []; for (let i = 0, x = 1; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 256) x ^= 0x11d; }
const mul = (a, b) => a && b ? EXP[(LOG[a] + LOG[b]) % 255] : 0;
function repair(data, n) {
    let g = [1]; for (let i = 0; i < n; i++) { const next = Array(g.length + 1).fill(0); g.forEach((c, j) => { next[j] ^= c; next[j + 1] ^= mul(c, EXP[i]); }); g = next; }
    const r = [...data, ...Array(n).fill(0)]; for (let i = 0; i < data.length; i++) { const c = r[i]; if (c) g.forEach((q, j) => { r[i + j] ^= mul(q, c); }); }
    return r.slice(data.length);
}
const MASKS = [(r, c) => (r + c) % 2 === 0, r => r % 2 === 0, (r, c) => c % 3 === 0, (r, c) => (r + c) % 3 === 0, (r, c) => ((r >> 1) + (c / 3 | 0)) % 2 === 0, (r, c) => r * c % 2 + r * c % 3 === 0, (r, c) => (r * c % 2 + r * c % 3) % 2 === 0, (r, c) => ((r + c) % 2 + r * c % 3) % 2 === 0];
const bch = (v, g, n) => { let d = v << n; const top = Math.floor(Math.log2(g)); for (let i = 31; i >= top; i--) if (d >>> i & 1) d ^= g << i - top; return v << n | d; };

/** `text` as rows of true (dark) and false. Throws if it is too long. */
export function qr(text) {
    const bytes = [...new TextEncoder().encode(text)], room = v => M[v].slice(1).reduce((s, [n, k]) => s + n * k, 0);
    let v = 1; while (v < M.length && bytes.length + 2 > room(v)) v++; if (v >= M.length) throw new Error('too long for a small square');
    // The bytes: how they are written, how many, themselves, and filled up.
    let bits = '0100' + bytes.length.toString(2).padStart(8, '0') + bytes.map(b => b.toString(2).padStart(8, '0')).join(''); const most = room(v) * 8;
    bits += '0'.repeat(Math.min(4, most - bits.length)); bits += '0'.repeat((8 - bits.length % 8) % 8); const data = bits.match(/.{8}/g).map(b => parseInt(b, 2)); for (let i = 0; data.length < room(v); i++) data.push(i % 2 ? 0x11 : 0xec);
    const [n, ...groups] = M[v], blocks = []; let at = 0; for (const [k, len] of groups) for (let i = 0; i < k; i++) { blocks.push(data.slice(at, at + len)); at += len; }
    const fix = blocks.map(b => repair(b, n)), out = []; for (let i = 0; i < Math.max(...blocks.map(b => b.length)); i++) for (const b of blocks) if (i < b.length) out.push(b[i]); for (let i = 0; i < n; i++) for (const b of fix) out.push(b[i]);
    const stream = out.map(b => b.toString(2).padStart(8, '0')).join('');
    // The parts that are always there.
    const S = 17 + 4 * v, base = Array.from({ length: S }, () => Array(S).fill(null)), put = (r, c, on) => { if (r >= 0 && c >= 0 && r < S && c < S) base[r][c] = on; };
    for (const [r0, c0] of [[0, 0], [0, S - 7], [S - 7, 0]]) for (let r = -1; r < 8; r++) for (let c = -1; c < 8; c++) put(r0 + r, c0 + c, r >= 0 && c >= 0 && r < 7 && c < 7 && (r === 0 || c === 0 || r === 6 || c === 6 || (r > 1 && r < 5 && c > 1 && c < 5)));
    for (const r0 of AT[v]) for (const c0 of AT[v]) if (base[r0][c0] === null) for (let r = -2; r < 3; r++) for (let c = -2; c < 3; c++) put(r0 + r, c0 + c, Math.max(Math.abs(r), Math.abs(c)) !== 1);
    for (let i = 8; i < S - 8; i++) base[6][i] = base[i][6] = i % 2 === 0;
    const info = q => { const f = bch(q, 0x537, 10) ^ 0x5412; return i => !!(f >> i & 1); };          // level M is 00, so it is the mask alone
    const form = (g, bit) => { for (let i = 0; i < 15; i++) { const on = bit(i); if (i < 6) g[i][8] = on; else if (i < 8) g[i + 1][8] = on; else g[S - 15 + i][8] = on; if (i < 8) g[8][S - 1 - i] = on; else if (i < 9) g[8][15 - i] = on; else g[8][14 - i] = on; } g[S - 8][8] = true; };
    form(base, () => false); if (v > 6) { const f = bch(v, 0x1f25, 12); for (let i = 0; i < 18; i++) { const on = !!(f >> i & 1), a = Math.floor(i / 3), b = i % 3 + S - 11; base[a][b] = base[b][a] = on; } }
    // The rest, up and down in pairs of columns, and the mask that makes the plainest square.
    const cells = []; for (let c = S - 1, up = true; c > 0; c -= 2, up = !up) { if (c === 6) c--; for (let i = 0; i < S; i++) { const r = up ? S - 1 - i : i; for (const q of [c, c - 1]) if (base[r][q] === null) cells.push([r, q]); } }
    let best = null; MASKS.forEach((m, k) => { const g = base.map(r => r.slice()); cells.forEach(([r, c], i) => { g[r][c] = (stream[i] === '1') !== m(r, c); }); form(g, info(k)); const p = _plain(g); if (!best || p < best.p) best = { p, g }; }); return best.g;
}
function _plain(g) {
    const S = g.length; let p = 0, dark = 0;
    for (const at of [(r, c) => g[r][c], (r, c) => g[c][r]]) for (let r = 0; r < S; r++) { let run = 1, line = ''; for (let c = 0; c < S; c++) { line += at(r, c) ? 1 : 0; if (c && at(r, c) === at(r, c - 1)) run++; else { if (run > 4) p += run - 2; run = 1; } } if (run > 4) p += run - 2; for (const q of ['10111010000', '00001011101']) for (let i = line.indexOf(q); i >= 0; i = line.indexOf(q, i + 1)) p += 40; }
    for (let r = 0; r < S; r++) for (let c = 0; c < S; c++) { dark += g[r][c]; if (r && c && g[r][c] === g[r - 1][c] && g[r][c] === g[r][c - 1] && g[r][c] === g[r - 1][c - 1]) p += 3; }
    return p + Math.floor(Math.abs(dark / (S * S) - 0.5) * 20) * 10;
}
/** The same, as a drawing: dark on white, with the white edge it needs. */
export function qrSvg(text) { const g = qr(text), S = g.length + 8; return `<svg class="qr" viewBox="0 0 ${S} ${S}" shape-rendering="crispEdges" role="img" aria-label="A code for your phone's camera"><rect width="${S}" height="${S}" fill="#fff"/><path fill="#000" d="${g.flatMap((row, r) => row.flatMap((on, c) => on ? [`M${c + 4} ${r + 4}h1v1h-1z`] : [])).join('')}"/></svg>`; }
