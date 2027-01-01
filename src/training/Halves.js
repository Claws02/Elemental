// ============================================================
// HALVES — one screen, two pictures: a camera and a frame for each of the two (D-064)
// ============================================================
//
// Each half has its own camera behind its own fighter, turned to the other one, and its own bars, names and buttons. How
// the screen is split is data/couch.js SPLITS, changed with one button at any time and kept on this device; the lens
// follows the shape a half comes to, whatever screen it is on (LENS). Renderer.render() draws `views`.
// ============================================================
import { THREE } from '../engine/lib.js';
import { CameraRig } from '../player/CameraRig.js';
import { BOOSTS } from '../data/boosts.js';
import { CALLED, LENS, SEATS, SPLITS } from '../data/couch.js';
import { BLOW, CAM } from '../data/training.js';
import { icon } from '../ui/Icons.js';
import { colour, el } from './Draw.js';

const KEPT = 'elemental.split', _v = new THREE.Vector3(), _f = new THREE.Vector3(), ORDER = Object.keys(SPLITS);
const mix = (a, b, k) => a + (b - a) * k, ease = (r, dt) => 1 - Math.exp(-r * dt);
/** The lens for a picture so wide for its height. */
export function lensFor(aspect) {
    const i = LENS.findIndex(l => l.at >= aspect), b = LENS[i < 0 ? LENS.length - 1 : i], a = LENS[Math.max(0, (i < 0 ? LENS.length : i) - 1)], k = b === a ? 0 : Math.max(0, Math.min(1, (aspect - a.at) / (b.at - a.at)));
    return Object.fromEntries(Object.keys(a).map(q => [q, mix(a[q], b[q], k)]));
}
/** How it was split last, on this device. */
export function keptSplit() { try { const k = localStorage.getItem(KEPT); return SPLITS[k] ? k : ORDER[0]; } catch (e) { return ORDER[0]; } }

export class Halves {
    constructor(couch) {
        this.couch = couch; this.a = couch.a; const g = this.a.g;
        this.root = el('div', 'c2'); this.all = SEATS.map((S, i) => {
            const cam = new THREE.PerspectiveCamera(50, 1, g.cam.cam.near, g.cam.cam.far), rig = new CameraRig(cam); rig.solids = g.cam.solids; rig.dist = rig.curDist = 7;
            const box = el('section', 'c2-half'); box.style.setProperty('--seat', S.colour); box.dataset.seat = i + 1; box.setAttribute('aria-label', S.name);
            box.innerHTML = '<div class="c2-top"><div class="c2-who"><b></b><span class="c2-wins"></span><span class="c2-has"></span></div><div class="c2-hp"><i></i><u></u></div><div class="c2-breath"><i></i></div></div>'
                + '<div class="c2-tag"><b></b><div><i></i></div></div><div class="c2-tell"></div><div class="c2-catch"><kbd></kbd></div><div class="c2-say" role="status"><b></b><span></span></div>'
                + '<div class="c2-moves" aria-hidden="true"></div><div class="c2-great"><svg viewBox="0 0 60 60"><circle cx="30" cy="30" r="26" pathLength="100"/><circle class="k" cx="30" cy="30" r="26" pathLength="100"/></svg><span></span><kbd></kbd></div><div class="c2-ice"></div><div class="c2-panel"></div>';
            this.root.append(box); const $ = s => box.querySelector(s);
            return { i, rig, cam, box, $, near: 0, view: { camera: cam, x: 0, y: 0, w: 1, h: 1 }, panel: $('.c2-panel') };
        });
        this.root.append(el('div', 'c2-line')); this.mid = el('div', 'c2-mid'); this.root.append(this.mid);
        document.getElementById('hud').append(this.root);
        this.set(keptSplit(), false); this._size = () => this.fit(); addEventListener('resize', this._size);
    }
    get views() { return this.all.map(h => h.view); }
    /** Split it that way. */
    set(k, keep = true) {
        this.split = SPLITS[k] ? k : ORDER[0]; this.root.dataset.split = this.split; if (keep) try { localStorage.setItem(KEPT, this.split); } catch (e) { /* this visit only */ }
        this.all.forEach((h, i) => { const q = SPLITS[this.split].of[i]; Object.assign(h.view, q); Object.assign(h.box.style, { left: `${q.x * 100}%`, top: `${q.y * 100}%`, width: `${q.w * 100}%`, height: `${q.h * 100}%` }); }); this.fit();
    }
    next() { this.set(ORDER[(ORDER.indexOf(this.split) + 1) % ORDER.length]); return SPLITS[this.split].name; }
    fit() { for (const h of this.all) { const a = innerWidth * h.view.w / (innerHeight * h.view.h); h.lens = lensFor(a); h.cam.aspect = a; h.cam.far = this.a.g.cam.cam.far; h.cam.updateProjectionMatrix(); h.box.dataset.shape = a < 1.15 ? 'tall' : a > 2.3 ? 'wide' : 'even'; } }
    show(on) { this.root.classList.toggle('on', on); }

    // ---- the cameras -------------------------------------------------------------------------------------------------

    /** Behind them at once, with no swing round. */
    snap() { for (const h of this.all) { const f = h.f, q = h.foe; if (!f || !q) continue; const p = f.body.position, o = q.body.position; h.rig.yaw = Math.atan2(p.x - o.x, p.z - o.z) + h.lens.side; h.rig.pitch = h.lens.pitch; h.rig.dist = h.rig.curDist = h.lens.dist; h.rig.focus.set(p.x, p.y - f.radius + 1.6, p.z); h.rig.fov = h.rig.baseFov = h.lens.fov; } }
    look(dt) {
        const C = this.couch, M = this.a.moves;
        for (const h of this.all) {
            const f = h.f, foe = h.foe, r = h.rig, L = h.lens; if (!f) continue;
            const p = f.body.position, at = _v.set(p.x, p.y - f.radius, p.z); let to = null; r.baseFov = L.fov;
            if (C.posing || (C.view === 'after' && C.won === h.i)) {       // from in front: who you are; or, won, how you look
                const wide = h.box.dataset.shape === 'wide', yaw = f.facing + (C.posing ? 0.35 : 1.25 + C.t * 0.12), d = wide ? 3.1 : C.view === 'join' || C.view === 'over' ? 5.4 : 4.6; r.yaw += Math.atan2(Math.sin(yaw - r.yaw), Math.cos(yaw - r.yaw)) * ease(5, dt); r.pitch += (0.06 - r.pitch) * ease(5, dt); r.dist += (d - r.dist) * ease(5, dt);
                at.y -= wide ? 0.35 : C.view === 'join' || C.view === 'over' ? 1.75 : C.posing ? 1.15 : 0.55; r.wide = 0; r.update(dt, at, null); continue;
            }
            const V = M.great.of(f) || M.great.against(f) || M.great.all.length ? M.great.view(f) : null;
            if (foe) {
                const q = foe.body.position, dx = p.x - q.x, dz = p.z - q.z, d = Math.hypot(dx, dz), k = Math.min(1, L.reach / Math.max(0.1, d));
                if (d > 1.2) { const a = Math.atan2(dx, dz) + L.side - r.yaw; r.yaw += Math.max(-4.5 * dt, Math.min(4.5 * dt, Math.atan2(Math.sin(a), Math.cos(a)) * ease(CAM.rate, dt))); }
                const up = Math.atan2(q.y - p.y - 1, Math.max(2, d)), want = Math.max(-0.12, V ? V.cam.pitch + L.pitch - CAM.pitch : L.pitch - Math.max(0, up) * 0.75); r.pitch += (want - r.pitch) * ease(CAM.rate, dt);
                if (V) { const k = f.leads ? 1.15 : 0.8, y = p.y - f.radius + 1.6; to = _f.set(p.x + (V.at.x - p.x) * k, y + (V.at.y - y) * k, p.z + (V.at.z - p.z) * k); }
                else { const y = p.y - f.radius + 1.6; to = _f.set(p.x + (q.x - p.x) * k, y + (q.y + foe.chest - y) * Math.max(k, 0.7), p.z + (q.z - p.z) * k); }
            }
            h.near *= Math.exp(-3.2 * dt);
            const D = V ? V.cam.dist * (L.dist / CAM.dist) * (f.leads ? 1 : 0.88) : L.dist * (1 - BLOW.near * h.near); r.dist += (D - r.dist) * ease(V ? 2.6 : D < r.dist ? 22 : 2, dt); r.wide = f.ride ? 5 : 0;
            r.update(dt, at, to);
        }
    }
    /** Where `p` is in half `h`: { x, y } in px from its corner, k px to a metre there; null behind it. */
    at(h, p) {
        const cam = h.cam, w = innerWidth * h.view.w, H = innerHeight * h.view.h; _v.copy(p); const d = _v.distanceTo(cam.position); _v.project(cam);
        return _v.z > 1 ? null : { x: (_v.x + 1) / 2 * w, y: (1 - _v.y) / 2 * H, w, h: H, k: H / (2 * Math.tan(cam.fov * Math.PI / 360) * Math.max(0.5, d)) };
    }

    // ---- the frames --------------------------------------------------------------------------------------------------

    /** Who is in which half, as a round begins. */
    names() {
        for (const h of this.all) {
            const S = this.couch.seats[h.i], O = this.couch.seats[1 - h.i], K = CALLED[S.hand?.kind || 'pad'];
            h.$('.c2-who b').textContent = S.name; h.$('.c2-tag b').textContent = O.name; h.$('.c2-tag').style.setProperty('--seat', SEATS[O.i].colour); h.$('.c2-wins').innerHTML = Array.from({ length: this.couch.need }, (_, i) => `<i class="${i < S.wins ? 'on' : ''}"></i>`).join(''); h.$('.c2-wins').setAttribute('aria-label', `${S.wins} rounds won`);
            h.$('.c2-has').innerHTML = S.has.map(k => icon(BOOSTS[k].icon)).join(''); h.$('.c2-has').setAttribute('aria-label', S.has.map(k => BOOSTS[k].name).join(', '));
            h.$('.c2-great kbd').textContent = K.great; h.$('.c2-catch kbd').textContent = S.hand?.kind === 'phone' ? 'hold still' : K.special; h.key = null; h.hp = -1;
        }
    }
    /** A word in one half. */
    say(i, text, e = null, sub = '', secs = 1.2) {
        const h = this.all[i], s = h.$('.c2-say'); s.style.setProperty('--rune', e ? colour(e) : '#fff3dc'); s.querySelector('b').textContent = text; s.querySelector('span').textContent = sub;
        s.classList.remove('on'); void s.offsetWidth; s.classList.add('on'); clearTimeout(h.T); h.T = setTimeout(() => s.classList.remove('on'), secs * 1000);
    }
    frame(dt) {
        const C = this.couch, live = C.view === 'fight' || C.view === 'after' || C.view === 'count';
        this.root.classList.toggle('live', live); if (!live) return;
        this.acc = (this.acc || 0) + dt; const slow = this.acc > 0.09; if (slow) this.acc = 0;
        for (const h of this.all) {
            const f = h.f, foe = h.foe, S = C.seats[h.i]; if (!f || !foe) continue; const K = CALLED[S.hand?.kind || 'pad'];
            if (Math.abs(f.hp - h.hp) > 0.002) { h.$('.c2-hp i').style.width = `${f.hp * 100}%`; h.$('.c2-hp u').style.width = `${f.hp * 100}%`; h.box.classList.toggle('low', f.hp < 0.3); h.hp = f.hp; }
            h.$('.c2-breath i').style.width = `${f.breath * 100}%`; h.$('.c2-breath').classList.toggle('winded', f.winded);
            // The other one: their name and bar over them; what they are about to do to you; what of theirs you could take.
            const s = this.at(h, _f.copy(foe.body.position).setY(foe.body.position.y + 1.15)), t = h.$('.c2-tag'), on = s && f.alive && foe.alive && s.x > 0 && s.x < s.w; t.style.display = on ? '' : 'none';
            if (on) { t.style.transform = `translate(${s.x.toFixed(1)}px, ${Math.max(s.h * 0.2, s.y).toFixed(1)}px) translate(-50%, -100%)`; if (Math.abs((h.oh ?? -1) - foe.hp) > 0.004) { h.oh = foe.hp; t.querySelector('i').style.width = `${foe.hp * 100}%`; } }
            const w = foe.tell, q = w && w.k > 0.25 && C.view === 'fight' ? this.at(h, foe.at(_f)) : null, T = h.$('.c2-tell'); T.style.display = q ? '' : 'none'; if (q) { T.style.transform = `translate(${q.x.toFixed(1)}px, ${q.y.toFixed(1)}px) translate(-50%, -50%) scale(${(2.1 - 1.1 * w.k).toFixed(2)})`; T.style.setProperty('--rune', w.el ? colour(w.el) : '#ff9a5a'); }
            const G = this.a.moves.take.of(f), o = G ? { p: this.a.moves.take.at(G, _f), q: G.q } : C.view === 'fight' ? S.brain.near() : null, u = o && this.at(h, o.p), X = h.$('.c2-catch'); X.style.display = u ? '' : 'none'; if (u) { X.classList.toggle('held', !!G); X.style.transform = `translate(${u.x.toFixed(1)}px, ${u.y.toFixed(1)}px) translate(-50%, -50%)`; X.style.setProperty('--rune', colour(o.q.mv.el)); }
            const will = f.will || 0, g = h.$('.c2-great'); g.classList.toggle('full', will >= 1 && !f.leads); if (Math.abs(will - (h.will ?? -1)) > 0.004) { h.will = will; h.$('.c2-great .k').style.strokeDasharray = `${(will * 100).toFixed(1)} 200`; } const ge = S.brain.greatEl; if (ge !== h.ge) { h.ge = ge; g.style.setProperty('--rune', colour(ge)); h.$('.c2-great span').innerHTML = icon(ge); }
            const ice = f.held?.kind === 'frozen' ? 'ice' : f.held ? 'held' : f.blindT > 0 ? f.blindOf === 'earth' ? 'sand' : 'steam' : ''; if (ice !== h.ice) { h.ice = ice; h.$('.c2-ice').dataset.of = ice; if (ice === 'ice' || ice === 'held') this.say(h.i, ice === 'ice' ? 'Frozen' : 'Held', 'water', S.hand?.kind === 'phone' ? 'tap, tap, tap to break it' : `press ${K.tap} again and again to break out`, 2); }
            if (!slow) continue;
            const list = C.lists && S.hand?.kind !== 'phone' ? S.brain.list() : [], key = list.map(q => q.name).join() + f.ready; if (key === h.key) continue; h.key = key; const L = h.$('.c2-moves'); L.classList.toggle('special', S.brain.special); L.classList.toggle('wait', !f.ready);
            L.innerHTML = list.map(q => `<p style="--rune:${colour(q.el)}"><kbd data-b="${q.motion}">${K[q.motion]}</kbd>${q.name}</p>`).join('');
        }
    }
    dispose() { removeEventListener('resize', this._size); for (const h of this.all) clearTimeout(h.T); this.root.remove(); }
}
