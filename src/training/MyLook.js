// ============================================================
// MY LOOK — the screen where you make your own fighter (data/looks.js FIGHTER, D-049)
// ============================================================
//
// You see them as you choose: turn them with a finger. A choice counts at once and is kept; it is who you are in
// the arena, and who the other phone sees in an online duel. What has to be bought or won first (data/purse.js) is tried
// on all the same: you see it on you, with its price, and it is yours when you buy it. Looks only: everybody is as big, as quick and as strong.
//
// The picture is its own small one (a canvas and a renderer of its own), there only while the screen is: the arena
// behind it stands still, and what is on its canvas can't be seen through a panel.
// ============================================================
import { THREE } from '../engine/lib.js';
import { HeroAnimator } from '../art/HeroModel.js';
import { FIGHTER, USUAL, fighterLook } from '../data/looks.js';
import { CUPS, WARES } from '../data/purse.js';
import { icon } from '../ui/Icons.js';
import { npcModel } from '../story/Npc.js';
import { el } from './Draw.js';
import { elementsOf } from './Motions.js';

const KEYS = Object.keys(FIGHTER), hex = c => '#' + c.toString(16).padStart(6, '0');

export class MyLook {
    /** `ui`: { btn, press } of Setup.js. `back()`: leave. */
    constructor(t, box, { btn, press, back }) { Object.assign(this, { t, box, btn, press, back }); this.turn = 0.45; this.spin = 0; }
    get now() { return this.trying || this.t.look || USUAL; }
    _put(a) { const L = this.t.purse.lacks(a || []); this.trying = L.keys.length ? a : null; if (!this.trying) this.t.dress(a); this._person(); this.draw(); }
    /** The screen is up, or gone. */
    open() { this._stage(); this.draw(); }
    close() {
        this.trying = null;
        cancelAnimationFrame(this.raf); this.raf = 0;
        if (!this.gl) return;
        this._empty();
        this.gl.dispose(); this.gl.forceContextLoss(); this.gl = this.scene = null;       // a phone has few of these to give
    }
    draw() {
        const { btn, press } = this, now = this.now, P = this.t.purse, coins = el('span', 'tr-coins', String(P.coins)), head = el('div', 'tr-sethead'), list = el('div', 'tr-wear');
        const undo = btn('Undo all', '', () => this._put(null)); undo.disabled = !this.t.look && !this.trying;
        head.append(btn('Back', '', this.back, 'tr-back'), el('h3', '', 'My look'), btn('Surprise me', '', () => this._put(KEYS.map(k => { const all = FIGHTER[k].of.map((_, n) => n).filter(n => P.has(`${k}.${n}`)); return all[Math.floor(Math.random() * all.length)]; }))), undo, coins);
        KEYS.forEach((k, i) => {
            const F = FIGHTER[k], row = el('div', F.says ? 'tr-kinds' : 'swatches'); row.setAttribute('role', 'group'); row.setAttribute('aria-label', F.name);
            F.of.forEach((v, n) => {
                const b = press(btn(F.says ? F.says[n] : '', '', () => this._put(now.map((q, j) => j === i ? n : q))), now[i] === n);
                b.dataset.wear = `${k}.${n}`;
                if (!P.has(b.dataset.wear)) { b.classList.add('ware'); b.append(el('small', '', WARES[b.dataset.wear] ? String(WARES[b.dataset.wear]) : 'to win')); }
                if (!F.says) { b.style.background = hex(v); b.setAttribute('aria-label', `${F.name} ${n + 1}`); }
                row.append(b);
            });
            list.append(el('div', 'label', F.name), row);
        });
        const top = this.box.querySelector('.tr-wear')?.scrollTop || 0;
        coins.insertAdjacentHTML('afterbegin', icon('coin')); coins.setAttribute('aria-label', `${P.coins} coins`);
        this.box.replaceChildren(...[head, this.view || el('div'), list, this.trying && this._till()].filter(Boolean)); this.box.classList.toggle('trying', !!this.trying);
        list.scrollTop = top;
    }

    // What you have on that isn't yours yet: what it costs, or how it is won.
    _till() {
        const { btn } = this, P = this.t.purse, L = P.lacks(this.trying), till = el('div', 'tr-till'), names = L.keys.map(k => { const [q, n] = k.split('.'), F = FIGHTER[q]; return F.says ? F.says[n] : `${F.name} colour`; }).join(', '), short = L.coins - P.coins;
        const off = btn('Take off', '', () => this._put(this.t.look || null), 'tr-quiet');
        if (L.prizes.length) till.append(el('p', '', `The crown can\u2019t be bought. It is won in the ${CUPS[L.prizes[0]].name}.`), off);
        else { const buy = btn(`Buy for ${L.coins}`, '', () => { const a = this.trying; if (P.buy(a)) { this.t.sound('chime'); this._put(a); } }, 'primary'); buy.disabled = short > 0; till.append(el('p', '', short > 0 ? `${names}: ${L.coins} coins. ${short} more to go.` : `${names}: ${L.coins} coins.`), off, buy); }
        return till;
    }

    // ---- the picture -------------------------------------------------------------------------------------------
    _stage() {
        if (this.gl) return;
        const c = el('canvas', 'tr-doll'); c.setAttribute('role', 'img'); c.setAttribute('aria-label', 'Your fighter. Drag to turn them.');
        this.view = c;
        try { this.gl = new THREE.WebGLRenderer({ canvas: c, antialias: true, alpha: true }); } catch (e) { console.warn('[look] no picture', e); return; }
        this.gl.toneMapping = THREE.ACESFilmicToneMapping; this.gl.toneMappingExposure = 1.05;
        this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(26, 1, 0.1, 20);
        const key = new THREE.DirectionalLight(0xffe8c8, 1.9 * Math.PI), rim = new THREE.DirectionalLight(0x9ec4ff, 0.9 * Math.PI);
        key.position.set(1.4, 2.4, 3); rim.position.set(-2, 1.6, -2.5);
        this.scene.add(new THREE.HemisphereLight(0xcfe0ff, 0x5a4a38, 0.8 * Math.PI), key, rim);
        c.onpointerdown = e => { e.stopPropagation(); c.setPointerCapture(e.pointerId); this.held = e.clientX; };
        c.onpointermove = e => { if (this.held == null) return; this.spin = (e.clientX - this.held) * 0.012; this.turn += this.spin; this.held = e.clientX; };
        c.onpointerup = c.onpointercancel = () => { this.held = null; };
        this._person();
        let was = performance.now();
        const frame = at => { this.raf = requestAnimationFrame(frame); const dt = Math.min(0.05, Math.max(0, at - was) / 1000); was = at; this._draw(dt); };
        this.raf = requestAnimationFrame(frame);
    }
    _empty() { if (!this.rig) return; this.scene.remove(this.rig.root); this.rig.root.traverse(o => { o.geometry?.dispose(); o.skeleton?.dispose(); }); this.rig = null; }
    _person() {
        if (!this.scene) return;
        this._empty();
        this.rig = npcModel(fighterLook(this.now));
        const was = this.anim; this.anim = new HeroAnimator(this.rig); if (was) { this.anim.p = was.p; this.anim.clock = was.clock; }
        this.rig.setElement(elementsOf(this.t.set.element)[0], { active: 0.5, now: true });
        this.scene.add(this.rig.root);
    }
    _draw(dt) {
        const c = this.view, w = c.clientWidth, h = c.clientHeight;
        if (!w || !h || !this.rig) return;
        const r = Math.min(2, devicePixelRatio || 1);
        if (c.width !== Math.round(w * r) || c.height !== Math.round(h * r)) { this.gl.setPixelRatio(r); this.gl.setSize(w, h, false); }
        if (this.held == null) { this.turn += this.spin; this.spin *= Math.exp(-5 * dt); }
        this.rig.root.rotation.y = this.turn;
        this.anim.update(dt, {}); this.rig.glow(dt, this.anim.clock);
        // All of them, whichever way the picture is longer.
        const tan = Math.tan(this.cam.fov * Math.PI / 360), far = Math.max(1.04 / tan, 0.62 / tan / (w / h));
        this.cam.aspect = w / h; this.cam.position.set(0, 1.15, far); this.cam.lookAt(0, 0.98, 0); this.cam.updateProjectionMatrix();
        this.gl.render(this.scene, this.cam);
    }
}
