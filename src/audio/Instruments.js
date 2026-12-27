// ============================================================
// INSTRUMENTS — an orchestra worked out from numbers (no recordings)
// ============================================================
//
// Each voice is a short buffer at a few pitches; the score plays it faster or slower for the notes between.
//
//   plucked   lute, harp        a string of noise that rings down (Karplus-Strong), through a small wooden body
//   held      strings, choir, horn, flute, glassy   many slightly different singers at once, all in one loop that never clicks:
//                               each harmonic is a narrow smear of frequencies with random phases, and one inverse
//                               Fourier transform makes the sound of it (PADsynth, N. O. Paul's method)
//   struck    bell, drum, frame, rim, shaker, swell
//
// Pure: bake(name, hz, rate) → Float32Array. Baker.js calls it off the main thread; qa/unit.mjs holds it to pitch.
// ============================================================

const TAU = Math.PI * 2;
/** Seeded, so an instrument is the same one every time. */
const dice = s => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };

/** In place, `n` a power of two. */
function fft(re, im, inverse) {
    const n = re.length;
    for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
    for (let len = 2; len <= n; len <<= 1) {
        const a = TAU / len * (inverse ? 1 : -1), h = len >> 1, wr = new Float64Array(h), wi = new Float64Array(h);
        for (let k = 0; k < h; k++) { wr[k] = Math.cos(a * k); wi[k] = Math.sin(a * k); }
        for (let i = 0; i < n; i += len) for (let k = 0; k < h; k++) { const u = i + k, v = u + h, x = re[v] * wr[k] - im[v] * wi[k], y = re[v] * wi[k] + im[v] * wr[k]; re[v] = re[u] - x; im[v] = im[u] - y; re[u] += x; im[u] += y; }
    }
}

// `amp(n, hz)`: how loud harmonic n is. `cents`: how far apart the players are. `breath`: air in it.
function held(hz, rate, { bits = 16, cents = 22, amp, breath = 0, seed = 7 }) {
    const n = 1 << bits, re = new Float64Array(n), im = new Float64Array(n), r = dice(seed + Math.round(hz)), mag = new Float64Array(n / 2);
    for (let h = 1; h * hz < Math.min(rate * 0.45, 9000); h++) {
        const a = amp(h, h * hz); if (a < 0.0004) continue;
        const f = h * hz, w = Math.max(1.2, (2 ** (cents / 1200) - 1) * f * h ** -0.15 / rate * n), c = f / rate * n;
        for (let i = Math.max(1, Math.floor(c - w * 4)); i <= Math.min(n / 2 - 1, c + w * 4); i++) { const x = (i - c) / w; mag[i] += a * Math.exp(-x * x) / Math.sqrt(w); }
    }
    if (breath) for (let i = 1; i < n / 2; i++) { const f = i * rate / n; mag[i] += breath * 0.02 * Math.exp(-(((f - hz * 2.5) / (hz * 2.2)) ** 2)); }
    for (let i = 1; i < n / 2; i++) { if (mag[i] < 1e-7) continue; const p = r() * TAU; re[i] = mag[i] * Math.cos(p); im[i] = mag[i] * Math.sin(p); re[n - i] = re[i]; im[n - i] = -im[i]; }
    fft(re, im, true);
    return level(Float32Array.from(re), 0.16);
}
/** To the same loudness, every one of them. */
function level(a, rms) { let e = 0; for (const x of a) e += x * x; const k = rms / Math.sqrt(e / a.length || 1); let top = 0; for (let i = 0; i < a.length; i++) { a[i] *= k; top = Math.max(top, Math.abs(a[i])); } if (top > 0.98) for (let i = 0; i < a.length; i++) a[i] *= 0.98 / top; return a; }
function peak(a, to) { let top = 0; for (const x of a) top = Math.max(top, Math.abs(x)); for (let i = 0; i < a.length; i++) a[i] *= to / (top || 1); return a; }

function plucked(hz, rate, { secs = 2.6, soft = 0.4, ring = 0.996, at = 0.18, body = [[190, 0.5], [410, 0.3]], seed = 3 }) {
    const n = rate * secs | 0, out = new Float32Array(n), N = rate / hz, L = Math.floor(N - 0.5), frac = N - 0.5 - L, line = new Float32Array(L + 2), r = dice(seed + Math.round(hz)), damp = Math.pow(ring, 220 / hz);
    let lp = 0; for (let i = 0; i < L; i++) { lp += (1 - soft) * ((r() * 2 - 1) - lp); line[i] = lp; }
    // Plucked `at` along its length: what has a still point there is missing.
    const c = Math.max(1, Math.round(L * at)), ex = line.slice(); for (let i = 0; i < L; i++) line[i] = ex[i] - 0.85 * ex[(i + L - c) % L];
    let mid = 0; for (let i = 0; i < L; i++) mid += line[i] / L; for (let i = 0; i < L; i++) line[i] -= mid;          // no weight to one side: a string goes round where it hangs, and what doesn't is only pressure on the ear
    let p = 0, last = 0, ap = 0, apx = 0;
    for (let i = 0; i < n; i++) {
        const x = line[p], y = 0.5 * (x + last) * damp; last = x;
        const k = (1 - frac) / (1 + frac), z = k * y + apx - k * ap; apx = y; ap = z;              // (the part of a sample that is left over, or it is out of tune)
        line[p] = z; p = (p + 1) % L; out[i] = x;
    }
    for (const [f, q] of body) { const w = TAU * f / rate, R = 0.985, a1 = 2 * R * Math.cos(w), a2 = -R * R; let y1 = 0, y2 = 0; for (let i = 0; i < n; i++) { const y = out[i] * (1 - R) + a1 * y1 + a2 * y2; y2 = y1; y1 = y; out[i] += y * q; } }
    for (let i = 0, x1 = 0, y1 = 0; i < n; i++) { const y = out[i] - x1 + 0.996 * y1; x1 = out[i]; y1 = y; out[i] = y; }
    const f = rate * 0.25 | 0; for (let i = 0; i < f; i++) out[n - 1 - i] *= i / f;
    for (let i = 0; i < 60; i++) out[i] *= i / 60;
    return peak(out, 0.8);
}

function struck(rate, secs, f) { const n = rate * secs | 0, out = new Float32Array(n), r = dice(11); for (let i = 0; i < n; i++) out[i] = f(i / rate, r); const e = Math.min(n, rate * 0.03 | 0); for (let i = 0; i < e; i++) out[n - 1 - i] *= i / e; return out; }
/** A skin: its note falls as it settles; a slap of noise on the front. */
const skin = (rate, secs, hi, lo, fall, decay, slap, over = 1.59) => { let ph = 0, ph2 = 0, l = 0; return peak(struck(rate, secs, (t, r) => { const f = lo + (hi - lo) * Math.exp(-t * fall); ph += TAU * f / rate; ph2 += TAU * f * over / rate; l += 0.25 * ((r() * 2 - 1) - l); return Math.sin(ph) * Math.exp(-t * decay) + 0.35 * Math.sin(ph2) * Math.exp(-t * decay * 2.2) + l * slap * Math.exp(-t * 60); }), 0.9); };

const formant = (f, list) => list.reduce((s, [c, w, a]) => s + a * Math.exp(-(((f - c) / w) ** 2)), 0);
const between = (f, a, b) => f < a ? 1 : Math.exp(-(f - a) / b);

/** `at`: the pitches each is baked at, Hz (none: it has no pitch). `loop`: held as long as the note is. */
export const INSTRUMENTS = {
    lute: { at: [110, 165, 247, 370, 554, 831], make: (hz, sr) => plucked(hz, sr, { secs: 2.4, soft: 0.35, ring: 0.9955, at: 0.14 }) },
    harp: { at: [98, 147, 220, 330, 494, 740, 1109], make: (hz, sr) => plucked(hz, sr, { secs: 3, soft: 0.66, ring: 0.9978, at: 0.3, body: [[150, 0.3]], seed: 9 }) },
    strings: { loop: true, at: [65, 98, 147, 220, 330, 494, 740], make: (hz, sr) => held(hz, sr, { bits: 17, cents: 26, seed: 5, amp: (n, f) => 1 / n * between(f, 900, 1500) * (0.6 + formant(f, [[480, 260, 0.7], [1100, 500, 0.5], [2600, 700, 0.35]])) }) },
    low: { loop: true, at: [41, 62, 93, 139], make: (hz, sr) => held(hz, sr, { bits: 17, cents: 17, seed: 6, amp: (n, f) => 1 / n ** 0.9 * between(f, 420, 420) }) },
    choir: { loop: true, at: [131, 196, 294, 440, 659], make: (hz, sr) => held(hz, sr, { bits: 17, cents: 34, seed: 8, breath: 0.5, amp: (n, f) => 1 / n ** 0.6 * (0.04 + formant(f, [[640, 150, 1], [1080, 170, 0.55], [2650, 300, 0.14]])) }) },
    horn: { loop: true, at: [98, 147, 220, 330, 494], make: (hz, sr) => held(hz, sr, { bits: 16, cents: 8, seed: 4, amp: (n, f) => 1 / n ** 0.5 * between(f, 800, 900) }) },
    flute: { loop: true, at: [294, 440, 659, 988], make: (hz, sr) => held(hz, sr, { bits: 16, cents: 5, seed: 2, breath: 1, amp: n => [0, 1, 0.42, 0.2, 0.06, 0.03, 0.012][n] || 0 }) },
    glass: { loop: true, at: [220, 330, 494, 740], make: (hz, sr) => held(hz, sr, { bits: 17, cents: 7, seed: 12, amp: n => [0, 1, 0.1, 0.32, 0.03, 0.14, 0, 0.06][n] || 0 }) },
    bell: { at: [294, 587, 1175], make: (hz, sr) => peak(struck(sr, 3.6, t => [[0.5, 0.3, 0.9], [1, 1, 1.2], [1.19, 0.35, 1.6], [2, 0.55, 1.9], [2.74, 0.4, 2.6], [3.76, 0.22, 3.6], [5.4, 0.12, 6]].reduce((s, [m, a, d]) => s + (hz * m < sr * 0.45 ? a * Math.sin(TAU * hz * m * t) * Math.exp(-t * d) : 0), 0) * Math.min(1, t * 900)), 0.7) },
    drum: { make: (_, sr) => skin(sr, 1.5, 128, 52, 26, 4.2, 1.6) },
    tom: { make: (_, sr) => skin(sr, 0.9, 205, 98, 30, 6.5, 1.8) },
    frame: { make: (_, sr) => skin(sr, 0.5, 340, 205, 45, 13, 2.6, 2.14) },
    rim: { make: (_, sr) => { let l = 0; return peak(struck(sr, 0.12, (t, r) => { const n = r() * 2 - 1, h = n - l; l += 0.45 * (n - l); return (h * 0.6 + Math.sin(TAU * 1720 * t) * 0.7 + Math.sin(TAU * 2380 * t) * 0.35) * Math.exp(-t * 62); }), 0.6); } },
    shaker: { make: (_, sr) => { let l = 0; return peak(struck(sr, 0.16, (t, r) => { const n = r() * 2 - 1, h = n - l; l += 0.7 * (n - l); return h * Math.min(1, t * 40) * Math.exp(-t * 32); }), 0.45); } },
    swell: { make: (_, sr) => { let l = 0; return peak(struck(sr, 2.6, (t, r) => { const n = r() * 2 - 1, h = n - l; l += 0.55 * (n - l); return h * (t < 1.6 ? (t / 1.6) ** 3 : Math.exp(-(t - 1.6) * 3.4)); }), 0.6); } },
};
/** Everything `names` need: [{ name, hz }] to bake. */
export const parts = names => names.flatMap(name => (INSTRUMENTS[name].at || [0]).map(hz => ({ name, hz })));
export const bake = (name, hz, rate) => INSTRUMENTS[name].make(hz, rate);
