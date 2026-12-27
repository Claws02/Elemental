// COMPOSE — a piece (data/music.js) written out: which note, when, how long. Pure, so qa/unit.mjs can hold every bar of it to its chords.

/** "1:1.5 2:.5 3' r" → [{ step, oct, alt, beats, at }] with `at` from the start. | is for the eye. */
export function read(text) {
    let at = 0; const out = [];
    for (const w of text.replace(/\|/g, ' ').trim().split(/\s+/)) {
        const m = /^(r|[1-7])([#b]?)([',]*)(?::([\d.]+))?$/.exec(w); if (!m) throw new Error(`music: what is "${w}"?`);
        const beats = m[4] ? +m[4] : 1; if (m[1] !== 'r') out.push({ step: +m[1], alt: m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0, oct: (m[3].match(/'/g) || []).length - (m[3].match(/,/g) || []).length, beats, at }); at += beats;
    }
    out.length_ = at; return out;
}
/** Step `s` of the scale (1 is home; 8 is home an octave up) → semitones over the key. */
export const semis = (scale, s, oct = 0, alt = 0) => { const i = s - 1, o = Math.floor(i / 7); return scale[i - o * 7] + 12 * (o + oct) + alt; };
/** Tone `i` of the chord on step `c`: 0 1 2, then the same again higher. */
export const tone = (scale, c, i) => semis(scale, c + [0, 2, 4][((i % 3) + 3) % 3] + 7 * Math.floor(i / 3));

/** The bars of `p`, in order: [{ section, pass, chord, first }] */
export function barsOf(p) {
    const seen = {}, out = [];
    [...p.form].forEach((s, k) => { seen[s] = (seen[s] || 0) + 1; const S = p.sections[s]; S.chords.forEach((c, i) => out.push({ s, i, pass: k + 1, chord: c, of: S.chords.length })); });
    return out;
}
const TUNES = new WeakMap();
const tuneOf = S => { if (!TUNES.has(S)) TUNES.set(S, read(S.tune)); return TUNES.get(S); };

/** What part `q` of piece `p` plays in bar `b`: [{ at, beats, semi, v, inst }] (`at` in beats from the bar line, `semi` over the key; drums have none). */
export function write(p, q, b) {
    const S = p.sections[b.s], n = p.beats, out = [], low = 12 * (q.oct || 0), C = b.chord;
    const near = c => c > 4 ? -7 : 0;                      // a chord on a high step sits under the key, not over it
    if (q.of === 'arp') {
        const a = q.arp.split(' '), every = q.every, k = Math.round(n / every);
        for (let i = 0; i < k; i++) { const t = a[i % a.length]; if (t === '-') continue; out.push({ at: i * every, beats: every * (q.short || 1.8), semi: tone(p.scale, C + near(C), +t) + low, v: i === 0 ? 1 : i % 2 ? 0.7 : 0.84, inst: q.by }); }
    } else if (q.of === 'pad') {
        // Close together, and moving as little as it can: each voice takes the nearest tone of the new chord.
        for (const base of [0, 4, 7]) { let best = null; for (let i = -3; i < 7; i++) { const s = tone(p.scale, C + near(C), i); if (best === null || Math.abs(s - base) < Math.abs(best - base)) best = s; } if (!out.some(o => o.semi === best + low)) out.push({ at: 0, beats: n * 1.06, semi: best + low, v: 0.8, inst: q.by }); }
    } else if (q.of === 'bass') { const s = tone(p.scale, C + near(C), 0) + low; out.push({ at: 0, beats: n * 1.02, semi: s, v: 0.9, inst: q.by }); }
    else if (q.of === 'first') { if (b.i % 4 === 0) out.push({ at: 0, beats: n, semi: tone(p.scale, C + near(C), 0) + low, v: 1, inst: q.by }); else if (b.i % 4 === 2) out.push({ at: n / 2, beats: n, semi: tone(p.scale, C + near(C), 2) + low, v: 0.6, inst: q.by }); }
    else if (q.of === 'tune' || q.of === 'thirds') {
        const from = b.i * n;
        for (const t of tuneOf(S)) if (t.at >= from - 1e-6 && t.at < from + n - 1e-6) {
            const at = t.at - from; let s = semis(p.scale, t.step, t.oct, t.alt);
            // Under it, the nearest tone of the chord at least a third down.
            if (q.of === 'thirds') { let best = null; for (let i = -6; i < 9; i++) { const c = tone(p.scale, C + near(C), i); if (c <= s - 3 && (best === null || c > best)) best = c; } s = best; }
            out.push({ at, beats: t.beats, semi: s + low, v: at === 0 ? 1 : 0.86, inst: q.by });
        }
    }
    return out;
}
/** Drums in bar `b`: `level` says which of them are in it. The last bar of a section leads into the next. */
export function beat(p, q, b, level) {
    const out = [], n = p.beats;
    for (const [inst, [pat, from]] of Object.entries(q.drums)) { if (level < from) continue; const k = pat.length; for (let i = 0; i < k; i++) if (pat[i] !== '-') out.push({ at: i * n / k, beats: 1, v: pat[i] === 'x' ? 1 : 0.55, inst }); }
    if (level > 0 && b.i === b.of - 1) for (let i = 0; i < 4; i++) out.push({ at: n - (4 - i) * n / 16, beats: 1, v: 0.55 + i * 0.15, inst: 'tom' });
    return out.sort((a, c) => a.at - c.at);
}
