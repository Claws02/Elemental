// ============================================================
// FIELD — the arena's moves, in the story's own fights (D-052)
// ============================================================
//
// One pair of hands (D-027). In any chapter with something to fight:
//
//   touch an enemy     you lock on, and the right thumb casts, exactly as in the arena: tap, swipe,
//                      circle, hold till it sparks. A stroke is whichever of your elements it is
//                      there; with only one learned, it has all four strokes
//   not locked on      the game's own controls, for the whole world, as they always were
//   the crosshair      shows only while something means you harm. Tapped: the next enemy, or, with only
//                      one, let go of it. Held: targeting off, and the elements by hand on everything
//
// What is yours here is what the story has given you: only the elements you have been taught (a wild one
// does as it likes, and that is the story of the first night), as strong as
// your Power in them has grown (FIELD.ranks), special moves once you have the Control for them
// (FIELD.special), a great move once you are strong enough altogether (FIELD.great).
//
// Only what means you harm can be locked on: a lantern minding its bridge or a shellback asleep in a ruin is
// the world, and answers to your hands, till it is a fight. What stops each creature is still its own
// affair (creatures/Behaviours.js): a blow from here arrives as fire, water, wind or a weight, no more.
// There is no ring, no round and nobody to beat the clock: Training.js without the arena round it.
// ============================================================
import * as Renderer from '../engine/Renderer.js';
import { ELEMENTS, FIELD, ROOM } from '../data/training.js';
import { KEY, Training, _read } from './Training.js';
import { CreatureFighter, HeroFighter } from './Fighters.js';
import { Mastery } from './Mastery.js';
import { mixOf } from './Motions.js';
import { Moves } from './Moves.js';
import { Panel } from './Panel.js';
import { blank, homeOf, tidy } from './Sets.js';
import { usual } from './Swing.js';

const nothing = () => {};
/** The arena's own furniture: not here. */
const NO_STAGE = { materials: [], pulse: nothing, draw: nothing, update: nothing, dispose: nothing };
const NO_TOPPLE = { posts: [], holds: [], can: () => false, at: () => -1, view: () => null, update: nothing, drop: nothing, dispose: nothing };
const NO_HANDS = { wallT: null, press: () => false, pressWall: () => false, feeble: nothing, update: nothing, dispose: nothing };

export const field = g => new Field(g);

export class Field extends Training {
    begin() {
        const g = this.g, saved = _read();
        this.field = true;
        this.set = { element: 'all', lock: 'on', movement: saved.set?.movement === 'off' ? 'off' : 'on', swing: saved.set?.swing === 'off' ? 'off' : 'on', opponent: 'duel', theirs: 'same', skill: 'normal', power: 'rising', hurt: 'on', list: 'on', rings: saved.set?.rings === 'on' ? 'on' : 'off' };
        this.results = {}; this.mastery = new Mastery(saved.mastery); this.mine = usual(saved.mine);
        this.sets = [tidy(saved.sets?.[saved.slot] || blank())]; this.slot = 0;           // the moves you chose in the arena are the ones you know
        this.centre = { x: 0, z: 0 }; this.room = ROOM;
        this.hero = new HeroFighter(g.player, g.vitals);
        this.fighters = [this.hero];
        this.stage = NO_STAGE; this.topple = NO_TOPPLE; this.hands = NO_HANDS;
        this.moves = new Moves(g, this);
        this.moves.show();
        Renderer.warm(this.moves.warm);
        this.target = null; this.touch = null; this.holdOn = null; this.last = null; this.queued = null; this.told = false;
        this.over = null; this.tally = { casts: 0, landed: 0, taken: 0, t: 0 };
        this.fov = g.cam.baseFov; this.was = null; this.whoT = 0; this.sure = [];
        g.vitals.soften = (a, cause, from) => from && this.hero.guard ? a * this.hero.guard.cut : a;
        this.panel = new Panel(this);
        this.off = [];
        this._key = e => { if (e.code === 'Tab' && (this.target || this.threat)) { e.preventDefault(); this.next(); } };
        addEventListener('keydown', this._key);
        this._learned();
    }
    keep() { try { const s = _read(); localStorage.setItem(KEY, JSON.stringify({ ...s, mastery: this.mastery.n, mine: this.mine })); } catch (e) { /* private mode: this visit only */ } }
    get against() { return FIGHT; }
    get chosen() { return this.sets[0]; }
    get home() { return this._home ||= homeOf(this.chosen, this.set.element); }
    /** The camera is the story's, or it is waiting on an answer: no fight now. */
    get hush() { const g = this.g; return !!(g.stage.on || g.story?.choosing || g.vitals.dead); }

    // ---- what is yours by now --------------------------------------------------------------------------------

    _learned() {
        const P = this.g.prog, els = ELEMENTS.filter(e => P.has(e) && !P.wild(e)), key = els.join();
        this.sure = els.filter(e => P.state(e) === 'trained' && P.level(e, 'control') >= FIELD.special);
        this.great = P.might() >= FIELD.great;
        if (key === this.els) return;
        this.els = key; this.known = els;
        if (els.length) this.set.element = mixOf(els);
        this._home = null; this.last = null;
        if (!els.length) this.unlock();
    }
    /** As strong as the element last used has grown; whatever you fight is as strong as it is. */
    rank(f) { if (!f.hero) return 0; const p = this.g.prog.power(f.used || this.known?.[0]); return FIELD.ranks.reduce((r, at, i) => p >= at ? i : r, 0); }
    onRank() {}
    get special() { return this.sure.length > 0 && super.special; }
    motion(m, meant, at, o = {}) { return super.motion(m, meant, at, o.sub && !this.sure.includes(this._elementOf(m)) ? { ...o, sub: false } : o); }
    greatPress(x, y) { return this.great && super.greatPress(x, y); }
    onWill(f) { if (this.great) super.onWill(f); }
    onMark(f) { if (this.great) super.onMark(f); }

    // ---- who it is against --------------------------------------------------------------------------------------

    /** Does it mean you harm? Then it can be locked on. */
    _hostile(c) {
        const s = c.sys, id = c.group.item.id;
        return !c.gone && !['dead', 'yield', 'flee', 'off', 'held'].includes(c.state) && !c.yielded && !(s.truce && !s.truce.has(id)) && (c.engaged || !!c.group.item.aggressive);
    }
    _who() {
        const h = this.hero.body.position, F = this.fighters, near = c => Math.hypot(c.pos.x - h.x, c.pos.z - h.z);
        let same = true;
        for (const c of this.g.creatures.all) {
            const f = c.fighter, d = near(c), in_ = f && F.includes(f), on = this._hostile(c) && d < (in_ ? FIELD.lose : FIELD.near);
            if (on && !in_) { F.push(f || new CreatureFighter(c, c.sp.name, 'wild')); same = false; }
        }
        // One that has gone is let go of only once nothing of the fight still holds it.
        for (const f of F.slice(1)) if (!this.g.creatures.all.includes(f.c) || !this._hostile(f.c) || near(f.c) > FIELD.lose) {
            if (f.held && !f.c.gone && f.c.state !== 'dead') continue;
            this.moves.states.free(f, 'up'); f.rush = f.shove = f.burn = null; F.splice(F.indexOf(f), 1); same = false;
        }
        this.threat = F.length > 1;
        if (!same) this.panel.refresh();
    }

    press(x, y, at) { if (!this.target && (this.hush || !this.known.length)) return false; return super.press(x, y, at); }
    lock(f) {
        if (this.hush || !this.known.length) return;
        const first = !this.target;
        super.lock(f);
        if (first && this.target) this.hero.restT = Math.max(this.hero.restT, 0.05);
    }
    // Said the first few times, each once: what the thumb does now, then what more it can do.
    _howTo() {
        const F = this.g.prog.flags, n = F.fieldTold || 0;
        const say = n === 0 ? 'Locked on. Right thumb: tap, swipe or draw a circle, and each is a different move. Tap the crosshair to let go.'
            : n === 1 ? 'Which way you move changes the move: push toward them, back away, or jump.'
            : n === 2 ? 'Swipe down to guard yourself.'
            : this.sure.length && !F.fieldSpark ? 'Your control has grown. Hold your thumb still till it sparks, then tap, swipe or circle: a special move.' : '';
        if (!say) return;
        if (n < 3) F.fieldTold = n + 1; else F.fieldSpark = true;
        this.panel.hint(say);
    }
    next() {
        const all = this.fighters.filter(f => this.moves.enemy(this.hero, f));
        if (this.target && all.length < 2) { this.unlock(); this.sound('menu'); return; }
        super.next();
    }
    unlock() { super.unlock(); this.hero.casting = null; }

    // ---- per frame ------------------------------------------------------------------------------------------------

    update(dt) {
        if ((this.whoT -= dt) <= 0) { this.whoT = 0.2; this._learned(); this._who(); }
        const h = this.hero, p = h.body.position, t = this.target;
        // The middle of it goes where it goes: nothing here has an edge.
        const q = t?.body.position || p, k = 1 - Math.exp(-3 * dt);
        this.centre.x += ((p.x + q.x) / 2 - this.centre.x) * k; this.centre.z += ((p.z + q.z) / 2 - this.centre.z) * k;
        if (Math.hypot(this.centre.x - p.x, this.centre.z - p.z) > FIELD.lose) { this.centre.x = p.x; this.centre.z = p.z; }
        this.moves.update(dt);
        this._thumbs(dt);
        if (t && this.hush) this.unlock();
        else if (t && (!t.alive || !this.fighters.includes(t))) {
            // On to whoever is nearest and still at you; or that was the last of them.
            this.letGo(); const n = this.nearest(h);
            if (n && n.body.position.distanceTo(p) < FIELD.near) { this.target = null; this.lock(n); } else this.unlock();
        }
        if (!this.great) h.will = 0;
        this._camera(dt);
        this.panel.root.classList.toggle('near', this.threat && this.known.length > 0 && !this.hush);
        document.getElementById('hud').classList.toggle('fighting', this.on);
        this.panel.update(dt);
    }
    dispose() { document.getElementById('hud').classList.remove('fighting'); super.dispose(); }
    // In the fight the camera stands where the arena's does; after it, back to where you had it.
    _camera(dt) {
        const cam = this.g.cam;
        if (this.target || this.moves.great.view()) { this.was ||= { dist: cam.dist, fov: cam.baseFov }; const to = this.view.fov, was = cam.baseFov; super._camera(dt); cam.baseFov = was + (to - was) * (1 - Math.exp(-4 * dt)); return; }
        if (!this.was) return;
        const k = 1 - Math.exp(-3 * dt), W = this.was;
        cam.baseFov += (W.fov - cam.baseFov) * k; cam.dist += (W.dist - cam.dist) * k;
        if (Math.abs(cam.dist - W.dist) < 0.05 && Math.abs(cam.baseFov - W.fov) < 0.1) { cam.baseFov = W.fov; this.was = null; }
    }
}
const FIGHT = { name: '', bots: 0 };
