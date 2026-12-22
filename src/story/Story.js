// ============================================================
// STORY — runs a scene's script: steps, lines, reactions, the end card
// ============================================================
//
// A scene's `script` (docs/SCENES.md) is data, written in Elemental-Editor:
//
//   { id, speaker: 'Cael',                  the character who speaks the lines
//     face: 'Cael',                         the story opens looking at this
//     flags: { caelTrust: 0 },              saved flags this scene starts if unset
//     steps: [ step, … ],                   run in order unless a step says `next`
//     reactions: [ reaction, … ],           the speaker answers what the player does
//     card: { title, lines, buttons } }     shown when a step does { card: true }
//
//   step: { id, say: [lines], objective, mark: objId, do: [actions],
//           waiting: [{ when, say, do }],   each time `when` becomes true in the step
//           until: cond, then: { say, do, next, outcome },
//           ends: [{ when, say, do, next, outcome }] }   first that holds wins (a step's own `next` serves those without one)
//
// Conditions and actions are listed in src/scene/schema.js. A step whose
// objective contains {held} shows the heldFor timer and a progress bar.
//
// Card text can read the outcome, counters, levels and flags:
//   {outcome|quiet=…|loud=…}   {fireSeen|0=…|1=…|*=You did it # times}   {earth.power}
// ============================================================

import { THREE } from '../engine/lib.js';
import { Ground } from '../world/Ground.js';
import { EventBus, EV } from '../core/EventBus.js';
import { ELEMENT } from '../art/Palette.js';
import { ABILITIES } from '../data/growth.js';
import { howTo } from '../ui/Guide.js';

const EVENTS = {
    playerFire:  [[EV.FIRE_STARTED, e => e.cause === 'player'], [EV.WILD_BURST, () => true]],
    tooHeavy:    [[EV.TOO_HEAVY, () => true]],
    playerBreak: [[EV.PIECE_BROKEN, e => e.cause === 'player']],
    playerThrow: [[EV.OBJECT_THROWN, () => true]],
    playerSurge: [[EV.SURGE, e => e.cause === 'surge']],
    targetDown:  [[EV.TARGET_DOWN, e => e.cause === 'player']],
    earthPulled: [[EV.EARTH_PULLED, e => e.cause === 'player']],
    earthRaised: [[EV.EARTH_RAISED, e => e.cause === 'player']],
    stoneCaught: [[EV.STONE_CAUGHT, () => true]],
    pulledThrow: [[EV.OBJECT_THROWN, e => /^Pulled_|_stone_/.test(e.id || '')]],
    gentleSet:   [[EV.PLATE, e => e.gentle]],          // a stone set down softly on a plate (the yard's drill)
    roughSet:    [[EV.PLATE, e => !e.gentle]],         // …dropped or thrown onto one
    creatureDown: [[EV.CREATURE, e => e.to === 'dead' && e.cause === 'player']],   // `match: { species }` for one kind
    playerDouse: [[EV.FIRE_OUT, e => e.cause === 'player' && e.doused]],       // a fire the player put out with water (`match: { id: 'Drill_*' }`)
    burnedOut:   [[EV.FIRE_OUT, e => e.burnedOut]],                            // something burned away (a drill's target, too slow)
    combo:       [[EV.COMBO, e => e.cause === 'player' && e.on !== false && e.phase !== 'made']],       // `match: { kind: 'steam' }` for one kind
    moved:       [[EV.MOBILITY, () => true]],                                  // a vault, a surf, a slam…  (`match: { kind }`)
    creature:    [[EV.CREATURE, () => true]],                                  // anything a creature does (`match: { species, to }`)
};

const RANK = { locked: 0, wild: 1, trained: 2 };        // New Game+ never takes back what you know

export class Story {
    /**
     * `hooks` connect the story to the game around it: { checkpoint(), travel(scene, at), ledger, session }.
     * `startStep` resumes at a step (coming back from a checkpoint).
     */
    constructor({ world, script, prog, channel, fire, hud, player, scene, hooks = {}, startStep = null }) {
        Object.assign(this, { world, script, prog, channel, fire, hud, player, hooks });
        this.id = script.id || world.data.id;
        this.steps = script.steps || [];
        this.speaker = script.speaker ? world.objects.get(script.speaker)?.npc || null : null;
        this.speakerName = this.speaker?.name || script.speaker || '';
        this.counters = {};
        this.outcome = null;
        this.queue = [];
        this.sayT = 0;
        this.time = 0;
        this.t = 0;
        this.heldT = 0;
        this.edges = new Map();
        this.step = null;
        this.marker = this._makeMarker(scene);
        for (const [k, v] of Object.entries(script.flags || {})) prog.flags[k] = prog.flags[k] ?? v;

        this.reactions = (script.reactions || []).map(r => ({ ...r, saidAt: -99, said: 0 }));
        // Who has been spoken to in this step (the `talked` condition).
        this.spokeTo = new Set();
        this.taught = []; this.taughtT = 0;          // techniques just learned, shown one after another
        this.off = [EventBus.on(EV.TALK, e => this.spokeTo.add(e.id))];
        for (const r of this.reactions) {
            // `match` picks events by their fields (a creature's species); `when` is a condition that must hold.
            for (const [type, ok] of EVENTS[r.on] || []) this.off.push(EventBus.on(type, e => {
                const is = (got, want) => typeof want === 'string' && want.endsWith('*') ? String(got ?? '').startsWith(want.slice(0, -1)) : got === want;      // 'Drill_*': a prefix
                if (ok(e) && (!r.match || Object.entries(r.match).every(([k, v]) => is(e[k], v))) && (!r.when || this.test(r.when))) this._react(r);
            }));
        }
        EventBus.emit(EV.LESSON, { id: this.id, step: 'start' });
        // Resuming: at the checkpoint's step; a story already finished stays finished.
        const first = startStep === 'done' ? 'done' : startStep && this.steps.some(x => x.id === startStep) ? startStep : this.steps[0]?.id;
        if (first) this.go(first);
    }

    dispose() { this.off.forEach(f => f()); }

    // ---- dialogue ----------------------------------------------------------------

    say(lines) { this.queue.push(...(lines || [])); }

    _dialogue(dt) {
        if (this.sayT > 0) {
            this.sayT -= dt;
            if (this.sayT <= 0 || this.hud.skipLine) { this.hud.skipLine = false; this.sayT = 0; this.hud.say(null); }
            return;
        }
        let line = this.queue.shift();
        if (!line) return;
        // "@Bram It's harvest eve!" is Bram speaking; "@you …" the protagonist; otherwise the script's speaker.
        let who = this.speakerName;
        const m = /^@(\S+)\s+/.exec(line);
        if (m) {
            line = line.slice(m[0].length);
            who = m[1] === 'you' ? (this.hooks.session?.work.custom?.name || 'You') : (this.world.objects.get(m[1])?.item.name || m[1]);
        }
        line = this.fill(line);
        this.hud.say(who, line);
        this.sayT = 1.6 + line.length * 0.055;
    }

    // ---- choices: the step waits until the player picks ------------------------------------

    _offerChoices(s) {
        if (this.choosing || this.talking || !s.choices?.length) return;
        this.choosing = s;
        this.hud.choices?.(s.choices.map(c => this.fill(c.label)), i => this.choose(i));
    }

    /** Pick choice `i` of the current step (the HUD's buttons call this; so can a test). */
    choose(i) {
        const s = this.choosing;
        const c = s?.choices?.[i];
        if (!c) return;
        this.choosing = null;
        this.hud.choices?.(null);
        if (c.flag) this.prog.flags[c.flag.name] = c.flag.value ?? true;
        EventBus.emit(EV.LESSON, { id: this.id, step: this.step, choice: i, label: c.label });
        this.say(c.say);
        this.act(c.do);
        this.go(c.next || s.next || this._next(s));
    }

    get talking() { return this.sayT > 0 || this.queue.length > 0; }

    // ---- reactions -------------------------------------------------------------------

    _react(r) {
        if (r.count) this.counters[r.count] = (this.counters[r.count] || 0) + 1;
        if (r.flag) this.prog.flags[r.flag.name] = (this.prog.flags[r.flag.name] || 0) + r.flag.add;
        this.act(r.do);                     // its actions, every time (a drill's Control, a hunt's reward)
        if (this.time - r.saidAt < (r.throttle ?? 0)) return;
        const lines = r.lines || [];
        if (!lines.length) return;
        r.saidAt = this.time;
        const n = r.count ? this.counters[r.count] : r.said + 1;
        const i = r.cycle ? r.said % lines.length : Math.min(lines.length - 1, n - 1);
        r.said++;
        this.say(lines[i]);
        const f = r.followUp;
        if (f && (!f.firstOnly || n === 1)) setTimeout(() => { if (!f.if || this.test(f.if)) this.say(f.say); }, (f.after || 0) * 1000);
    }

    // ---- conditions ---------------------------------------------------------------------

    /** Does condition `c` hold now? */
    test(c) {
        if (!c) return true;
        const [k, v] = Object.entries(c)[0] || [];
        const held = this.channel.held?.entry?.id || null;
        switch (k) {
        case 'talking': return this.talking === !!v;
        case 'time': return this.t >= v;
        case 'talked': return this.spokeTo.has(v);
        case 'near': { const o = this.world.objects.get(v.obj), q = o?.npc?.position || o?.mesh?.position, h = this.player.position; return !!q && !o.hidden && Math.hypot(q.x - h.x, q.z - h.z) <= (v.r ?? 4); }
        case 'level': return this.prog.level(v.el, v.track || 'control') >= (v.atLeast ?? 1);     // an element's level, 1 … 11
        case 'held': return v === '*' ? !!held : held === v;
        case 'heldFor': return this.heldT >= v.secs;
        case 'signal': return this.world.signal(v.obj, v.name);
        case 'wire': return this.world.wires.isLive(v);
        case 'broken': return (this.world.objects.get(v.obj)?.count?.('broken') || 0) >= (v.min ?? 1);
        case 'burned': return (this.world.objects.get(v.obj)?.count?.('burned') || 0) >= (v.min ?? 1);
        case 'burning': return (this.fire.burningCount() > 0) === !!v;
        case 'count': return (this.counters[v.name] || 0) >= (v.min ?? 1);
        case 'flag': { const f = this.prog.flags[v.name]; return v.is === undefined || v.is === '' ? !!f : String(f) === String(v.is); }
        case 'state': return String(this.hooks.session?.state(v.id) ?? '') === String(v.is ?? '');
        case 'ledger': return (this.hooks.ledger?.get(v.tally, v.region) || 0) >= (v.min ?? 1);
        case 'standing': return (this.hooks.ledger?.standing(v.region) ?? 2) >= (v.atLeast ?? 0);
        case 'many': {                 // how many objects whose names start with `prefix` give `signal`
            let n = 0;
            for (const [id, o] of this.world.objects) if (id.startsWith(v.prefix || '') && (!v.type || o.type === v.type) && this.world.signal(id, v.signal)) n++;
            return n >= (v.min ?? 0) && n <= (v.max ?? Infinity);
        }
        case 'all': return v.every(x => this.test(x));
        case 'any': return v.some(x => this.test(x));
        case 'not': return !this.test(v);
        }
        console.warn('[story] unknown condition', c);
        return false;
    }

    // ---- actions ------------------------------------------------------------------------

    /** Run one action, or a list. */
    act(a) {
        if (!a) return;
        if (Array.isArray(a)) { a.forEach(x => this.act(x)); return; }
        const [k, v] = Object.entries(a)[0] || [];
        switch (k) {
        case 'say': this.say(v); break;
        case 'do': this.world.act(v.obj, v.action); break;
        case 'reveal': [].concat(v).forEach(id => this.world.reveal(id)); break;
        case 'hide': [].concat(v).forEach(id => this.world.hide(id)); break;
        case 'grant': this.prog.grant(v.el, v.track, v.amount, `${this.id}:${this.step}`); break;
        case 'flag': this.prog.flags[v.name] = (this.prog.flags[v.name] || 0) + v.add; break;
        case 'count': this.counters[v.name] = (this.counters[v.name] || 0) + (v.add ?? 1); break;
        case 'saveFlag': this.prog.flags[v] = { outcome: this.outcome, ...this.counters }; this.prog._save(); this.hooks.checkpoint?.(this.step); break;
        case 'card': if (v) this._card(); break;
        case 'checkpoint': if (v) this.hooks.checkpoint?.(this.step); break;     // its own step: it may be resuming, mid-construction
        case 'travel': this.hooks.travel?.(v.scene, v.at || 'start'); break;
        case 'setFlag': this.prog.flags[v.name] = v.value === 'true' ? true : v.value === 'false' ? false : isNaN(+v.value) || v.value === '' ? v.value : +v.value; break;
        case 'setState': this.hooks.session?.setState(v.id, v.value || null); break;
        case 'ledger': this.hooks.ledger?.add(v.tally, v.add, v.region); break;
        case 'setElement': if (this.prog.flags.ngplus && RANK[v.state] <= RANK[this.prog.state(v.el)]) break; this.prog.setState(v.el, v.state); if (v.power !== undefined) this.prog.els[v.el].power = v.power; this.prog._save(); break;
        case 'mood': this.hooks.mood?.(v.name, v.secs ?? 0); break;
        case 'douseAll': this.hooks.douseAll?.(v); break;
        case 'hint': this.hud.hint?.(this.fill(String(v))); break;
        case 'npc': { const n = this.world.objects.get(v.id)?.npc; if (v.at) n?.placeAt(v.at.x, v.at.z); n?.setRole(v.role, v.target, v.route); break; }
        case 'ignite': {                // set alight everything whose id starts with one of `prefix`, not on the player's account
            const pre = String(v.prefix || '').split(',').map(x => x.trim()).filter(Boolean);
            for (const t of this.world.sys?.interactables?.things || []) if (pre.some(x => t.id.startsWith(x)) && !this.fire.isBurning(t)) {
                if (v.dry) { this.fire.renew?.(t); this.fire.dry?.(t); }      // a drill's target: whole and dry first, so it catches again
                this.fire.ignite(t, 'environment', { direct: true });
            }
            break;
        }
        case 'water': {                 // every water whose id starts with one of `prefix` (comma-separated)
            const pre = String(v.prefix || '').split(',').map(x => x.trim()).filter(Boolean);
            for (const [id, o] of this.world.objects) if (o.type === 'water' && pre.some(x => id.startsWith(x))) o.setLevel?.(v.level, v.secs ?? 0, v.settle);
            break;
        }
        case 'protect': this.hooks.protect?.(+v || 0); break;
        case 'flameSpill': this.hooks.flameSpill?.(v); break;
        case 'surge': this.hooks.surge?.(v.el, { cause: v.cause || 'awakening', target: v.target || null }); break;
        case 'cam': this.hooks.stage?.shoot(v); break;
        case 'ash': this.hooks.stage?.ash(v); break;
        case 'horizon': this.hooks.stage?.horizon(v.k, v.secs); break;
        case 'carry': this.hooks.stage?.carry(v || null); break;
        case 'sound': { const o = v.obj && this.world.objects.get(v.obj)?.item; EventBus.emit(EV.SOUND, { name: v.name, k: v.k ?? 1, ...(o ? { x: o.x, z: o.z } : {}) }); break; }
        case 'shake': this.hooks.shake?.(v); break;
        case 'learn': for (const id of [].concat(v)) this._learn(id); break;
        case 'ending': if (v) this.hooks.ending?.(); break;
        default: console.warn('[story] unknown action', a);
        }
    }

    /** An ability taught: from now on it answers. The lesson brings the Control it needs with it. */
    _learn(id) {
        const a = ABILITIES[id];
        if (!a || this.prog.flags['learned.' + id]) return;
        this.prog.flags['learned.' + id] = true;
        const el = this.prog.els[a.needs[0]];
        if (a.control && el && this.prog.level(a.needs[0], 'control') < a.control) el.control = (a.control - 1) / 10 + 0.001;
        this.prog._save();
        EventBus.emit(EV.LEARNED, { ability: id, el: a.needs[0], name: a.name });
        this.taught.push(`${a.name}. ${howTo(id)}`);
    }

    // ---- steps -------------------------------------------------------------------------------

    get current() { return this.steps.find(s => s.id === this.step) || null; }

    /**
     * The truce: while a step sets the player a task (an objective), wild creatures
     * leave them to it. Returns the creature groups the step itself is about (its
     * mark, what it waits on, its `fight` list), who fight on; null when there's no
     * truce (no task, or the step says `truce: false`).
     */
    truce() {
        const s = this.current;
        if (!s?.objective || s.truce === false) return null;
        const keep = new Set([].concat(s.fight || []));
        if (s.mark) keep.add(s.mark);
        const scan = c => { if (!c || typeof c !== 'object') return; if (typeof c.obj === 'string') keep.add(c.obj); for (const v of Object.values(c)) scan(v); };
        scan(s.until); scan(s.ends);
        return keep;
    }

    go(id) {
        if (this.choosing) { this.choosing = null; this.hud.choices?.(null); }
        this.step = id || 'done';
        this.t = 0;
        this.heldT = 0;
        this.edges.clear();
        this.spokeTo.clear();
        const s = this.current;
        this._objective(s);
        this._mark(null);
        EventBus.emit(EV.LESSON, { id: this.id, step: this.step });
        if (!s) return;
        // A `fresh` waiting entry answers only what changes from here on: true already as the step begins, it waits.
        (s.waiting || []).forEach((w, i) => { if (w.fresh) this.edges.set(i, this.test(w.when)); });
        this.say(s.say);
        this.act(s.do);
    }

    _next(s) {
        const i = this.steps.indexOf(s);
        return this.steps[i + 1]?.id || 'done';
    }

    _objective(s, progress = null) {
        if (!s?.objective) { this._objKey = null; this.hud.objective(null); return; }
        const hf = this._heldFor(s);
        const text = this.fill(hf ? s.objective.replace('{held}', Math.min(hf.secs, this.heldT).toFixed(1)) : s.objective);
        // A step waiting on a level (a drill) shows how far there is to go: the bar fills toward it.
        const lv = this._levelGoal(s);
        if (lv) { const e = this.prog.els[lv.el], at = Math.min(e[lv.track || 'control'], 0.999) * 10 + 1; progress = Math.min(1, (at - 1) / Math.max(1, (lv.atLeast ?? 1) - 1)); }
        const key = text + (hf ? this.heldT.toFixed(1) : '') + (progress ?? '');
        if (key === this._objKey) return;
        this._objKey = key;
        this.hud.objective(text, hf ? Math.min(1, this.heldT / hf.secs) : progress);
    }

    /** The `level` condition a step's endings wait on, if any (its `until`, or its first ending). */
    _levelGoal(s) {
        const find = c => {
            if (!c) return null;
            if (c.level) return c.level;
            for (const k of ['all', 'any']) if (c[k]) for (const x of c[k]) { const f = find(x); if (f) return f; }
            return null;
        };
        return find(s.until) || find(s.ends?.[0]?.when);
    }

    _heldFor(s) {
        const find = c => {
            if (!c) return null;
            if (c.heldFor) return c.heldFor;
            for (const k of ['all', 'any']) if (c[k]) for (const x of c[k]) { const f = find(x); if (f) return f; }
            return null;
        };
        return find(s.until) || (s.ends || []).map(e => find(e.when)).find(Boolean) || null;
    }

    update(dt) {
        if (this.taught.length && (this.taughtT -= dt) <= 0 && !this.talking) { this.hud.hint?.(this.taught.shift()); this.taughtT = 6; }
        this.time += dt;
        this.t += dt;
        this._dialogue(dt);
        const s = this.current;
        if (!s) { this._mark(null); return; }
        this._mark(s.mark || null);

        // A held-steady timer: runs while the stone is in the hand; a drop
        // after a moment resets it ("Again. Slower.").
        const hf = this._heldFor(s);
        if (hf) {
            const held = this.channel.held?.entry?.id === hf.obj;
            if (held) this.heldT += dt;
            else if (this.heldT > 0.3) { this.heldT = 0; this.say(hf.lost); }
        }
        if (hf || this._levelGoal(s) || /\{/.test(s.objective || '')) this._objective(s);       // live: a timer, a level, a filled value

        (s.waiting || []).forEach((w, i) => {
            const now = this.test(w.when), was = this.edges.get(i) || false;
            this.edges.set(i, now);
            if (now && !was) { this.say(w.say); this.act(w.do); }
        });

        if (s.choices?.length) { this._offerChoices(s); return; }
        const ends = s.ends || (s.until ? [{ when: s.until, ...(s.then || {}) }] : []);
        for (const e of ends) {
            if (!this.test(e.when)) continue;
            if (e.outcome) {
                this.outcome = e.outcome;
                EventBus.emit(EV.LESSON, { id: this.id, step: 'done', outcome: e.outcome });
            }
            this.say(e.say);
            this.act(e.do);
            this.go(e.next || s.next || this._next(s));
            break;
        }
    }

    // ---- the marker: a ring of Earth light over what to use next ------------------------------

    _makeMarker(scene) {
        const m = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.05, 8, 28),
            new THREE.MeshBasicMaterial({ color: ELEMENT.earth.rune, transparent: true, opacity: 0.85 }));
        m.rotation.x = Math.PI / 2;
        m.visible = false;
        scene.add(m);
        return m;
    }

    /** The thing this step is waiting for you to touch or work (its id), or null: a bystander mustn't take that touch. */
    get asking() { const s = this.current, o = s?.until?.signal?.obj; return o && o === s.mark ? o : null; }

    _mark(id) {
        const inst = id && this.world.objects.get(id);
        if (!inst || inst.hidden) {
            this.marker.visible = false;
            if (this.speaker) this.speaker.point = null;
            return;
        }
        let x, z, top;
        const e = inst.entries[0];
        if (inst.top) {
            top = inst.top();
            const p = e && inst.type === 'rock' ? e.body.position : inst.item;
            x = p.x; z = p.z;
        } else {
            const b = new THREE.Box3().setFromObject(inst.mesh);
            if (b.isEmpty()) { x = inst.item.x; z = inst.item.z; top = Ground.height(x, z) + 2; }      // a zone, an exit: nothing drawn
            else { top = b.max.y; x = (b.min.x + b.max.x) / 2; z = (b.min.z + b.max.z) / 2; }
        }
        const y = top + 0.35;
        this.marker.visible = true;
        this.marker.position.set(x, y + Math.sin(this.time * 3) * 0.08, z);
        if (this.speaker) this.speaker.point = new THREE.Vector3(x, y, z);
    }

    // ---- the end card ---------------------------------------------------------------------------

    fill(text) {
        return text.replace(/\{([^{}]+)\}/g, (_, body) => {
            const [key, ...cases] = body.split('|');
            let val;
            if (key === 'outcome') val = this.outcome;
            else if (key === 'name') val = this.hooks.session?.work.custom?.name || 'you';
            else if (/^(earth|fire|water|air)\.(power|control)$/.test(key)) { const [el, tr] = key.split('.'); val = this.prog.level(el, tr); }
            else if (/^(earth|fire|water|air)\.state$/.test(key)) val = this.prog.state(key.split('.')[0]);
            else if (key in this.counters) val = this.counters[key];
            else if (key in this.prog.flags) val = this.prog.flags[key];
            else val = 0;
            if (!cases.length) return String(val);
            const map = cases.map(c => c.split('=')).map(([k, ...r]) => [k, r.join('=')]);
            const hit = map.find(([k]) => k === String(val)) || map.find(([k]) => k === '*');
            return hit ? hit[1].replace(/#/g, String(val)) : '';
        });
    }

    _card() {
        const c = this.script.card;
        if (!c) return;
        this.hud.card({
            title: this.fill(c.title || ''),
            lines: (c.lines || []).map(l => this.fill(l)).filter(Boolean),
            // { label, travel: { scene, at } }: the story goes on in another scene.
            buttons: (c.buttons || []).map(b => b.travel ? { ...b, href: '#', go: () => this.hooks.travel?.(b.travel.scene, b.travel.at || 'start') } : b),
        });
    }
}
