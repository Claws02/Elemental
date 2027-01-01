// ============================================================
// GAME — one scene, played (the bootstrap, as a function)
// ============================================================
//
// Wires the independent systems together and runs the loop. Each system owns
// its own state; this file only decides the ORDER things happen in a frame:
//
//   intent (what the finger means) → channel (forces on what is held)
//     → earth (sensing) → player (velocity) → physics step
//     → fire (contacts recorded in the step, burning, spread) → water (stream, orbs) → air (wind)
//     → the scene (structures, plates, wires, characters) → the story
//     → particles → camera → render
//
// startGame() plays a scene (src/scene/schema.js) and returns { stop }. The
// game page (main.js) calls it once; Elemental-Editor's Play button calls it
// with the scene being edited, and stop() when the player goes back to editing.
// ============================================================

import { THREE } from './engine/lib.js';
import * as Renderer from './engine/Renderer.js';
import * as Physics from './engine/Physics.js';
import { kitMaterials } from './engine/Kit.js';
import { skinMaterial } from './world/Skin.js';
import { EventBus, EV } from './core/EventBus.js';
import { buildScene, wireScene } from './scene/Loader.js';
import { Interactables } from './world/Interactables.js';
import { PlayerController } from './player/PlayerController.js';
import { CameraRig } from './player/CameraRig.js';
import { Channel } from './elements/Channel.js';
import { EarthSystem } from './elements/EarthSystem.js';
import { FireSystem } from './elements/FireSystem.js';
import { WaterSystem } from './elements/WaterSystem.js';
import { AirSystem } from './elements/AirSystem.js';
import { FireFx } from './art/FireFx.js';
import { Intent } from './input/Intent.js';
import { Gestures } from './input/Gestures.js';
import { Hud } from './ui/Hud.js';
import { Progression } from './core/Progression.js';
import { whenHolds } from './scene/when.js';
import { Talk } from './story/Talk.js';
import { Story } from './story/Story.js';
import { Stage } from './story/Stage.js';
import { architectMaterials } from './creatures/Architect.js';
import { Session } from './core/SaveGame.js';
import { Ledger } from './core/Ledger.js';
import { Vitals } from './player/Vitals.js';
import { rememberScene } from './scene/Loader.js';
import { Creatures } from './creatures/Creatures.js';
import { Surges } from './elements/Surges.js';
import { Earthworks } from './elements/Earthworks.js';
import { Juice } from './art/Juice.js';
import { Haptics } from './art/Haptics.js';
import { nextHop, NAMES } from './data/world.js';
import { Ground } from './world/Ground.js';
import { ELEMENT } from './art/Palette.js';
import { AimAssist } from './input/AimAssist.js';
import { Particles } from './art/Particles.js';
import { Grass } from './world/Grass.js';
import * as Lights from './engine/Lights.js';
import { lavaMaterial } from './world/WaterBodies.js';
import { ElementFx, fireShellMaterial } from './art/ElementFx.js';
import { Ice } from './elements/Ice.js';
import { Lava } from './elements/Lava.js';
import { Firestorm } from './elements/Firestorm.js';
import { Mud } from './elements/Mud.js';
import { Glide } from './elements/Glide.js';
import { FlameJet } from './elements/FlameJet.js';
import { Mobility } from './elements/Mobility.js';
import { Combos } from './elements/Combos.js';
import { Settings } from './core/Settings.js';
import { audio } from './audio/AudioSystem.js';

/**
 * @param {object} o
 * @param {HTMLCanvasElement} o.canvas
 * @param {HTMLElement} o.hudEl
 * @param {object} o.data       the scene
 * @param {Function} [o.onEnding] the story is over (save) → the epilogue and the credits
 * @param {Function} [o.onLink] catch the end card's buttons (href) instead of following them
 * @param {Session} [o.session]  the save session (none: a throwaway one that never writes)
 * @param {boolean} [o.fresh]     entering the scene anew (settings.resetProgress applies); false when coming back from a checkpoint
 * @param {string} [o.at]         arrive at the player start with this name
 * @param {object} [o.spawnAt]    arrive exactly here ({ x, z, facing }): a checkpoint
 * @param {string} [o.step]       resume the story at this step: a checkpoint
 * @param {Function} [o.onDeath]  the hero died: (cause) → the caller goes back to the checkpoint
 * @param {Function} [o.lab]      an experiment that sits on top of the game: (api) → { press, drag, release, second, on, carry, before, update,
 *                                focus, pose, dispose } (src/training/Training.js). Without one, nothing here changes.
 * @param {Function} [o.onTravel] an exit or the story leads to another scene: (sceneId, at)
 */
export function startGame({ canvas, hudEl, data, onLink = null, session = null, fresh = true, at = 'start', spawnAt = null, step = null, onDeath = null, onTravel = null, onQuit = null, onEnding = null, lab: makeLab = null }) {
    EventBus.reset();
    const { renderer, scene, camera } = Renderer.init(canvas);
    Physics.init();
    Renderer.setQuality(Settings.get('quality'));
    const offSettings = Settings.on((k, v) => { if (k === 'quality') Renderer.setQuality(v); });

    const st = data.settings || {};
    const profile = st.profile === 'story' ? 'story' : 'sandbox';
    session ||= new Session(0, null, { persist: false });
    const prog = new Progression(profile, { session });
    // A story told to its end stays told: coming back (an exit, travel) never starts it over or resets progress.
    const toldKey = `story:${data.id}`, told = session.state(toldKey) === 'done', stepKey = `step:${data.id}`;
    if (st.resetProgress && fresh && !told && !prog.flags.ngplus) prog.reset();
    Renderer.setMood(st.mood || 'day');
    Renderer.setView(st.view?.far || (st.terrain ? 170 : 95));
    const world = buildScene(scene, data, { flag: n => prog.flags[n], state: id => session.state(id) });
    const arrive = spawnAt || world.spawns[at] || world.spawn;
    const player = new PlayerController(scene, arrive, session.work.custom?.look || null);
    const cam = new CameraRig(camera);
    cam.solids = world.solids;
    cam.yaw = player.facing + Math.PI;
    cam.focus.set(arrive.x, 1.6, arrive.z);

    const interactables = new Interactables();
    const channel = new Channel({ camera, hero: player, prog });
    scene.add(channel.tether);
    const earth = new EarthSystem({ hero: player, rocks: world.rocks, channel, prog });
    const elementFx = new ElementFx(scene);                  // the elements' materials' clock, wind ribbons, ground plates (art/ElementFx.js)
    const particles = new Particles(scene);                  // every particle in the game: two draw calls, aged on the GPU (art/Particles.js)
    const fx = new FireFx(scene, Renderer.quality.tier === 'mobile' ? { flames: 320, smoke: 120 } : { flames: 480, smoke: 160 });
    const fire = new FireSystem({ scene, fx, interactables, channel, hero: player, prog });
    const water = new WaterSystem({ scene, camera, interactables, channel, hero: player, fire, fx, solids: world.solids, prog });
    fire.water = water;          // a stream puts fire out as fast as Water Control allows (data/growth.js douseTime)
    const air = new AirSystem({ scene, camera, interactables, channel, hero: player, fire, solids: world.solids, prog });
    const works = new Earthworks({ scene, hero: player, camera });
    works.things = interactables;            // pulled and caught stones are things to lift
    works.rocks = world.rocks;
    wireScene(world, { interactables, fire, water, channel });
    const forget = rememberScene(world, session);
    const grass = world.terrain ? new Grass(scene, world.terrain) : null;
    // Whose is it: a piece of a building answers for the building (Veyra_House_02_W1_P03 → Veyra_House_02).
    const ownerOf = id => {
        for (let s = String(id); s; s = s.includes('_') ? s.slice(0, s.lastIndexOf('_')) : '') {
            const o = world.objects.get(s);
            if (o) return o.item.owner || 'none';
        }
        return 'none';
    };
    const ledger = new Ledger(session, st.region || 'verdant', ownerOf);
    const vitals = new Vitals({ player, fire });
    const creatures = new Creatures({ scene, world, player, vitals, fire, channel, prog });
    const juice = new Juice({ scene, hero: player, cam });
    const offGauge = EventBus.on(EV.GAUGE, g => hud.gauge?.(g.off ? null : g));
    // The journey: where the story says you're bound (prog.flags.journey, a scene id). Where no story step
    // names a goal, the compass points at the exit that leads that way (data/world.js), across scenes.
    let journeyText = null;
    const journey = () => {
        const to = prog.flags.journey;
        if (!to || to === data.id) return null;
        const hop = nextHop(data.id, to, n => prog.flags[n]), exit = hop && world.objects.get('Exit_' + hop);
        return exit ? { to, at: exit.item, text: `Journey: ${NAMES[to] || to} (by way of ${NAMES[hop] || hop})`.replace(` (by way of ${NAMES[to] || to})`, '') } : null;
    };     // shake, flashes, flares, shockwaves, marks on the ground
    const ice = new Ice({ scene, fire, fx, creatures });
    Object.assign(creatures, { ice, water });
    const offAudio = audio.attach({ id: data.id, mood: st.mood || 'day', player, cam, world, prog, fire, water, vitals, moves: null, combos: null, jet: null, intent: null });
    // Aim assist: a flick that's nearly on a target lands on it (Lock / Assist / Off, saved on the device).
    const assist = new AimAssist({ scene, camera, hero: player, world });
    assist.creatures = creatures;
    channel.assist = assist;          // the frostmaw's walls, the brinecoil's charged streams
    const storm = new Firestorm({ fire, fx, creatures });
    const mud = new Mud({ scene, fire, creatures, player });
    const glide = new Glide({ player, prog, fire });
    const jet = new FlameJet({ scene, player, fire, fx, prog, creatures, interactables });
    const lava = new Lava({ scene, fire, fx, water, creatures, vitals, player });
    const moves = new Mobility({ scene, player, prog, glide, works, water, fire, fx, creatures, vitals });
    const combos = new Combos({ scene, player, prog, fire, fx, water, creatures, mud, lava, waters: world.waters, jet, interactables });
    combos.iceMat = ice.mat;
    world.waters.safe = p => combos.onGlass(p);
    EventBus.on(EV.OBJECT_THROWN, e => { if (e.cause === 'player') combos.meteor(channel.lastThrown); });
    const surges = new Surges({ prog, player, fire, fx, water, world, creatures, vitals });
    // Compile every shader now, while loading: the first fire, ice or lava then doesn't stall a frame to build one.
    Renderer.warm([kitMaterials().body, kitMaterials().sheen, kitMaterials().glow, kitMaterials().leaf, kitMaterials().ground, kitMaterials().crown, skinMaterial(), lavaMaterial(), ice.mat, mud.mat, lava.hot, lava.crust, water.mat, jet?.beamMat, (fire._shellMat ||= fireShellMaterial()), ...combos.materials, ...architectMaterials(), ...elementFx.materials].filter(Boolean));
    let leaving = false;
    // A checkpoint: here, now, this step. Dying comes back to it; the save slot gets it.
    // `story` is declared here and set below: a story resuming at a checkpointed step checkpoints
    // from inside its own constructor, before `new Story` has returned (it passes its step).
    let story = null;
    const checkpoint = (step = story?.step) => {
        const p = player.body.position;
        const where = { scene: data.id, spawn: { x: +p.x.toFixed(2), z: +p.z.toFixed(2), facing: +player.facing.toFixed(3) }, step: step || null };
        session.work.meta.scene = data.id;
        if (step && step !== 'done') session.setState(stepKey, step);       // leave the scene and come back: the story's still here
        session.checkpoint(where);
        EventBus.emit(EV.CHECKPOINT, where);
        return where;
    };
    const travel = (to, where = 'start') => {
        if (leaving) return;
        leaving = true;
        session.work.checkpoint = { scene: to, at: where, spawn: null, step: null };
        session.work.meta.scene = to;
        session.checkpoint();
        onTravel?.(to, where);
    };
    world.onExit = (to, where) => travel(to, where);
    // A road the story hasn't reached (data/world.js ROADS): whoever keeps it says why, and the hero is turned back.
    world.onBlocked = (it, road) => {
        const back = world.spawns[`from_${it.to}`];
        if (back) { player.body.position.set(back.x, Ground.height(back.x, back.z) + 0.6, back.z); player.body.velocity.set(0, 0, 0); }
        if (road?.say?.length && !story?.talking) { hud.say(road.who, road.say[0]); clearTimeout(blockedSay); blockedSay = setTimeout(() => hud.say(null), 3500); }
        EventBus.emit(EV.ROAD_CLOSED, { to: it.to });
    };
    let blockedSay = 0;
    // A level gained: the world slows for a beat, the screen flashes the element's colour.
    const LEVEL_SLOW = 0.7;
    let levelSlow = 0;
    const offGrowth = EventBus.on(EV.GROWTH, e => {
        levelSlow = LEVEL_SLOW;
        const c = ELEMENT[e.el].rune;
        juice.flash?.(`rgba(${c >> 16 & 255},${c >> 8 & 255},${c & 255},1)`, 0.28, 0.6);
    });
    vitals.onDeath = cause => { if (!leaving) { leaving = true; hud.died?.(cause); setTimeout(() => onDeath?.(cause), 1600); } };
    const intent = new Intent({ camera, hero: player, channel, interactables, fire, earth, water, air, prog, works, ice, storm, mud, jet, creatures, moves, combos });
    const hud = new Hud(hudEl);
    hud.onLink = onLink;
    // The settings button: pause, save here and now, aim assist, and back to the title.
    hud.menu?.({ assist, knows: a => prog.can(a), pause: v => { paused = v && !lab?.live; audio.duck(v); }, save: () => { if (vitals.dead) return false; checkpoint(); return session.persist !== false; }, quit: onQuit || null });
    if (data.script) EventBus.on(EV.LESSON, e => { if (e.step === 'done') session.setState(toldKey, 'done'); });
    const stage = new Stage({ cam, hero: player, world });
    // The end: the world holds still behind the epilogue (ui/Ending.js), and what's done is kept.
    const ending = () => {
        if (leaving) return;
        leaving = true;
        prog.flags.ended = true;
        delete prog.flags.journey;
        session.setState('step:halcyra', null);                 // its story picks its free-roam step afresh
        session.work.checkpoint = { scene: 'halcyra', at: 'start', spawn: null, step: null };       // where Continue and Free Roam pick up
        session.work.meta.scene = 'halcyra';
        session.checkpoint();
        document.body.classList.add('ending');
        onEnding?.(session.work);
    };
    glide.heats = () => [...world.braziers.map(b => b.flame), ...(world.vents || []).filter(v => v.live)];
    // A story can wait on the world: `script.when` (a showWhen expression, e.g. "lesson1") must hold for it to run.
    const storyOn = data.script && (!data.script.when || whenHolds(data.script.when, { flag: n => prog.flags[n], state: id => session.state(id) }));
    story = storyOn ? new Story({ world, script: data.script, prog, channel, fire, hud, player, scene, startStep: told ? 'done' : step || session.state(stepKey), hooks: { checkpoint: step => checkpoint(step), travel, ledger, session, stage, shake: k => juice.shake(+k || 0), ending: () => ending(),
        mood: (n, secs) => { Renderer.setMood(n, secs); EventBus.emit(EV.MOOD, { name: n, secs }); }, douseAll: v => fire.douseAll(v?.by || 'environment'), surge: (el, o) => surges.surge(el, o),
        protect: v => { vitals.floor = v; }, flameSpill: v => { jet.spill = { target: v.target, radius: v.radius ?? 8, after: v.after || 0, cause: v.cause || 'awakening' }; } } }) : null;
    if (story) hud.story();
    // Anyone can be talked to: a tap on a person (story/Talk.js).
    const talk = new Talk({ world, story, hud, prog, ledger, session, channel, fire, camera, hero: player });
    intent.talk = talk;
    // Whoever says it, their mouth moves with it (art/Face.js).
    const mouths = who => {
        if (!who) return null;
        const w = who.toLowerCase(), first = w.split(' ').at(-1), n = (world.npcs || []).filter(n => { const id = n.id.split('_')[0].toLowerCase(); return !world.objects.get(n.id)?.hidden && (id === w || id === first || world.objects.get(n.id)?.item.name === who); }), h = player.position;
        if (talk.busy && talk.who === who && talk.npc) return talk.npc.anim;
        if (n.length) return n.sort((a, b) => a.position.distanceToSquared(h) - b.position.distanceToSquared(h))[0].anim;
        const c = creatures.all.find(c => c.sp.person === first || c.sp.name.toLowerCase() === w);
        return c ? c.model.anim : who === (session.work.custom?.name || 'Ash') || w === 'you' ? player.anim : null;
    };
    let speaks = null;
    EventBus.on(EV.SAY, e => { speaks?.face?.say(null); speaks = mouths(e.who); speaks?.face?.say(e.line, e.cps); });
    const haptics = new Haptics({ hero: player, intent });
    // Cael's charm: refused, it stays in your pocket, and you can put it on any time. Once on, it stays on.
    const wearCharm = () => {
        if (story?.choosing || prog.flags.charm !== 'refused') return;
        hud.choices(['Put the charm on. It stays on.', 'Not now'], i => {
            hud.choices(null);
            if (i !== 0) return;
            prog.flags.charm = 'worn';
            prog._save();
            EventBus.emit(EV.CHARM, { worn: true });
            hud.log('The charm is on. What is wild in you goes still.');
            checkpoint();
        });
    };
    Object.assign(audio.game, { moves, combos, jet, intent, story, talk });
    let charmShown;
    if (story && !spawnAt) {
        // The story opens looking at what the script names (Lesson I: Cael).
        const f = data.script.face && world.objects.get(data.script.face);
        if (f) {
            const c = f.item, p = player.body.position;   // the mesh has not synced yet
            player.facing = Math.atan2(c.x - p.x, c.z - p.z);
            player.rig.root.rotation.y = player.facing;
            cam.yaw = player.facing + Math.PI;
            cam.pitch = 0.22;
            cam.dist = 5.5;
            cam.focus.set(p.x, 1.6, p.z);
        }
    }

    // Arriving is a checkpoint: dying before the next one comes back here.
    if (!spawnAt) checkpoint();

    let pressYaw = 0, lab = null;
    const input = new Gestures(canvas, {
        press: (x, y, t) => { pressYaw = cam.yaw; if (lab?.press(x, y, t)) return true; return intent.press(x, y); },
        second: (x, y) => lab?.on ? lab.second(x, y) : intent.second(x, y),
        claims: (x, y) => !lab?.on && prog.has('air') && air.onHero(x, y),
        drag: (x, y, t, way) => lab?.drag(x, y, way, t) ? undefined : intent.drag(x, y, t),
        release: r => lab?.release(r) || intent.release(r),
        orbit: (dx, dy) => cam.orbit(dx, dy),
        zoom: f => cam.zoom(f),
        stick: s => hud.stick(s),
        secondRelease: r => lab?.on || intent.secondRelease(r),
        flick: r => { if (intent.flick(r)) cam.yaw = pressYaw; },      // the swipe was a dash, not a look round: undo the look
        jump: () => player.jump(),
        // At a desk there is no second finger: E is it on the hero, Q on the ground under the pointer.
        key: code => {
            if (code === 'KeyE') { const c = air.center(); intent.second(c.x, c.y); }
            if (code === 'KeyQ') intent.second(intent.x, intent.y);
        },
    });
    hud.jump?.(() => player.jump());

    // A big scene: what is far off is not drawn (the fog has it by then). Checked a few times a second.
    const CULL = Renderer.viewFar() * 0.95;          // the view distance this device draws to
    let cullT = 0;
    // Two on one screen (training/Couch.js): the middle between them, and a camera each.
    const heart = () => lab?.heart || player.position;
    const cull = dt => {
        if ((cullT -= dt) > 0) return;
        cullT = 0.3;
        Physics.park(heart(), lab?.room?.park || 50);          // static bodies far from the hero leave the physics world
        if (!world.terrain) return;
        const c = lab?.heart || camera.position;
        for (const inst of world.objects.values()) {
            const m = inst.mesh;
            if (!m || inst.hidden || inst.batched || inst.type === 'water') continue;
            const it = inst.item;
            m.visible = Math.hypot((it.x || 0) - c.x, (it.z || 0) - c.z) < (inst.npc ? Math.min(CULL, 70) : CULL);     // people cost a rig each: nearer
        }
        for (const b of world.batches) b.mesh.visible = Math.hypot(b.x - c.x, b.z - c.z) < CULL + 28;
    };

    const _size = new THREE.Vector2(), STILL = { x: 0, y: 0, run: 0 };
    const frameInfo = { held: null, hero: player.position };
    let last = performance.now(), raf = 0, running = true, paused = false;
    let swumOnce = false;          // the swimming hint, said once
    // A hand on a standing stone: the hero turns to it and lays a hand on it.
    const offTouch = EventBus.on(EV.STONE_TOUCHED, e => {
        const m = world.objects.get(e.id)?.mesh;
        if (!m) return;
        player.faceTarget = m.position.clone();
        player.anim.touch?.(1.6);
        setTimeout(() => { if (player.faceTarget?.equals?.(m.position)) player.faceTarget = null; }, 1700);
    });
    // The compass's pips: who walks with you, and the ways out near by. Worked out a few times a second.
    let pipList = [], pipT = 0;
    const FRIENDS = new Set(['Cael', 'Bram']);
    const pips = p => {
        if (performance.now() < pipT) return pipList;
        pipT = performance.now() + 250;
        pipList = [];
        const add = (kind, x, z) => { if (Math.hypot(x - p.x, z - p.z) > 6) pipList.push({ kind, bearing: Math.atan2(x - p.x, -(z - p.z)) }); };
        for (const n of world.npcs || []) if (FRIENDS.has(n.id.split('_')[0]) && n.rig.root.parent && !world.objects.get(n.id)?.hidden) add('friend', n.position.x, n.position.z);
        for (const o of world.objects.values()) if (o.type === 'exit' && !o.hidden && Math.hypot(o.item.x - p.x, o.item.z - p.z) < 90) add('way', o.item.x, o.item.z);
        return pipList;
    };
    // Where a frame's time goes (the benchmark and the debug readout read it): ms, smoothed.
    const perf = { frame: 16.7, update: 0, physics: 0, render: 0, frames: 0, onFrame: null };
    let lowPowerSaid = false, lowPowerT = 0;
    const ease = (k, v) => { perf[k] += (v - perf[k]) * 0.1; };
    function frame(now) {
        if (!running) return;
        raf = requestAnimationFrame(frame);              // first: one that goes wrong is not the last (core/Faults.js)
        audio.update(Math.max(0, Math.min(0.1, (now - last) / 1000)));
        // Paused (the settings menu): the world holds still and the last frame stays on screen.
        if (paused) { const gone = Math.max(0, Math.min(0.1, (now - last) / 1000)); last = now; lab?.idle?.(gone); return; }
        const t0 = performance.now();
        // Capped at 0.1 s: Physics sub-steps cover that without slow motion, and
        // a longer hitch is treated as a pause rather than a teleport. Never
        // negative: the first rAF timestamp can predate `last`.
        const raw = (now - last) / 1000;
        // A level gained slows the world for a beat (EV.GROWTH below), easing back to full speed.
        if (levelSlow > 0) levelSlow = Math.max(0, levelSlow - raw);
        // A blow lands (Juice.stop): the world all but holds still for a few hundredths of a second.
        juice.rawDt = raw;
        const dt = Math.max(0, Math.min(0.1, raw)) * (levelSlow > 0 ? 0.3 + 0.7 * (1 - levelSlow / LEVEL_SLOW) ** 2 : 1) * (juice.stopT > 0 ? 0.06 : 1);
        last = now;
        Renderer.adapt(raw);
        EventBus.tick(dt);

        intent.update(dt);
        channel.update(dt);
        assist.update(dt, channel.held);
        earth.update(dt);
        player.rig.setElement(intent.element, { active: !['idle', 'done'].includes(intent.state), progress: intent.ring()?.progress ?? 0, wild: !!intent.element && prog.wild(intent.element) });
        const pose = lab?.pose() || channel.pose();
        if (pose && intent.state !== 'idle' && intent.state !== 'done') pose.mode = intent.state;    // the stance: holding, stream, jet, wind, ground, raising
        const mv = stage.on ? STILL : input.moveVector();       // the camera is the story's: the hero stands
        moves.update(dt, Math.hypot(mv.x, mv.y) > 0.2);
        lab?.carry();
        player.update(dt, mv, cam.moveYaw, pose);
        glide.update(dt);
        const tp = performance.now();
        lab?.before(dt);
        Physics.step(dt);
        const tp1 = performance.now();
        glide.after();
        world.waters.update(player);         // wading or swimming, where physics just put the hero (Vitals: water breaks a fall)
        works.update(dt, channel.held?.entry || null);
        ice.update(dt);
        lava.update(dt);
        mud.update(dt);
        fire.update(dt);
        water.update(dt);
        air.update(dt);
        combos.update(dt, channel.held?.entry || null);
        frameInfo.held = channel.held?.entry || null;
        creatures.truce = story?.truce() || null;     // at a story task, wild creatures leave you to it
        creatures.update(dt);
        jet.update(dt);
        world.update(dt, frameInfo);
        vitals.update(dt);
        surges.update(dt);
        // The first time in deep water: how to get out, and what water takes away.
        if (player.swimming && !swumOnce) { swumOnce = true; hud.hint?.('Swimming: head for a bank and swim into it to climb out. Fire won’t light in deep water, and stone won’t rise from it.'); }
        world.waters.burn(dt, { vitals, creatures, fire });
        cull(dt);
        grass?.update(heart());
        if (charmShown !== prog.flags.charm) { charmShown = prog.flags.charm; hud.charm?.(charmShown === 'refused' ? wearCharm : null); }
        hud.vitals?.(vitals.danger);
        hud.health?.(vitals.health / 100);
        hud.rings?.(prog.els);
        story?.update(dt);
        talk.update(dt);
        particles.update(dt, renderer.getDrawingBufferSize(_size).y * (lab?.views?.[0].h || 1));
        elementFx.update(dt);
        stage.update(dt);
        lab?.update(dt);
        const held = lab?.focus() || channel.held?.entry.mesh.position || channel.aim?.pos || null;
        const views = lab?.views || null;
        if (views) lab.lookAll(dt); else cam.update(dt, lab?.eye || player.position, held);          // (`eye`: somebody else, watched)
        cam.wide = moves.surfing || moves.sliding ? 6 : player.gliding ? 5 : jet.on ? 4 : 0;
        juice.wild(intent.element && !['idle', 'done'].includes(intent.state) && prog.wild(intent.element) ? intent.element : null, dt);
        juice.update(dt);
        Lights.update(dt, heart());
        haptics.update(dt);
        if (views) for (const v of views) juice.apply(v.camera); else juice.apply(camera);              // shake, after the rig has placed the camera
        // The compass: the way the camera looks (north is -z, east +x), and where the story's marker is.
        {
            const p = player.position;
            let mk = story?.marker?.visible ? story.marker.position : null;
            if (!story?.current?.objective) {                // no story goal here: the journey's, if any
                const j = journey();
                const text = j?.text || null;
                if (text !== journeyText) { journeyText = text; hud.objective(text); }
                if (j && !mk) mk = { x: j.at.x, z: j.at.z };
            } else journeyText = null;
            hud.compass(-cam.yaw, mk ? { bearing: Math.atan2(mk.x - p.x, -(mk.z - p.z)), dist: Math.hypot(mk.x - p.x, mk.z - p.z) } : null, pips(p));
        }
        Renderer.updateMood(dt);
        Renderer.followSun(heart());
        const tr = performance.now();
        Renderer.render(dt, views);
        const tr1 = performance.now();
        ease('frame', raw * 1000); ease('physics', tp1 - tp); ease('render', tr1 - tr); ease('update', (tr - t0) - (tp1 - tp));
        perf.frames++;
        perf.onFrame?.({ raw: raw * 1000, update: (tr - t0) - (tp1 - tp), physics: tp1 - tp, render: tr1 - tr });

        hud.setElement(intent.element);
        hud.ring(intent.ring());
        const ri = Renderer.info();
        if (!views) hud.threats(creatures.threats(), cam.cam);          // a blow coming from out of view (D-032)
        hud.update(dt, { calls: ri.calls, tris: ri.triangles, physics: Physics.stats(), barricade: world.barricade?.summary() || null, fire: fire.stats(), fx: fx.stats(), perf, ratio: Renderer.quality.pixelRatio, level: Renderer.quality.level });
        // iOS Low Power Mode holds every page at 30 fps: the frame is 33 ms though the game's own work is light. Say so, once.
        if (!lowPowerSaid && perf.frames > 240 && perf.frame > 31 && perf.frame < 36 && perf.update + perf.physics + perf.render < 9 && (lowPowerT += dt) > 4) {
            lowPowerSaid = true;
            hud.hint?.('Running at 30 fps: if Low Power Mode is on, turning it off lets the game run at 60.');
        } else if (perf.frame < 30) lowPowerT = 0;
    }
    raf = requestAnimationFrame(frame);

    // QA handle: the tests drive the game through this, never through private state.
    const api = {
        ready: true,
        THREE, Physics, EventBus, scene, world, room: world, player, channel, assist, earth, fire, water, air, fx, intent, interactables, cam, input, prog, story, hud, data, juice, sound: audio, haptics, particles, elementFx,
        session, ledger, talk, stage, vitals, creatures, surges, works, ice, lava, storm, mud, glide, jet, moves, combos, wearCharm, checkpoint, travel,
        pause: v => { paused = !!v && !lab?.live; },
        quit: onQuit,                    // back to the title, where there is one
        isPaused: () => paused,          // a function: main.js copies the api, which would freeze a getter
        renderInfo: () => ({ ...Renderer.info(), pixelRatio: Renderer.quality.pixelRatio, level: Renderer.quality.level }),
        perf,
        setView: far => Renderer.setView(far),
        setMood: (n, s) => Renderer.setMood(n, s),
        throwRockAt(i, target, speed = 30) {
            const e = world.rocks[i];
            const dir = new THREE.Vector3(target.x, target.y, target.z).sub(e.mesh.position).normalize();
            channel.throwEntry(e, dir, speed);
        },
    };

    lab = makeLab?.(api) || null;
    if (lab) { api.lab = lab; audio.game.lab = lab; }

    function stop() {
        running = false;
        lab?.dispose();
        cancelAnimationFrame(raf);
        story?.dispose();
        stage.dispose();
        document.body.classList.remove('ending');
        offAudio();
        offSettings();
        offTouch();
        talk.dispose();
        ledger.dispose();
        creatures.dispose();
        works.dispose();
        juice.dispose();
        haptics.dispose();
        offGauge();
        offGrowth();
        assist.dispose();
        particles.dispose();
        elementFx.dispose();
        ice.dispose();
        lava.dispose();
        mud.dispose();
        moves.dispose();
        combos.dispose();
        grass?.dispose();
        vitals.dispose();
        forget();
        input.dispose();
        hud.dispose();
        EventBus.reset();
        Renderer.dispose();
    }
    return { stop, api };
}
