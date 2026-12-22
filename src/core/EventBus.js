// ============================================================
// EVENT BUS — every meaningful action becomes a world event (§40)
// ============================================================
//
// Phase 1 only needs the bus itself: the destruction system emits events and
// the debug HUD listens. NPC memory, reputation and quests (later phases)
// subscribe to the same events, so gameplay code never needs to know they
// exist. That is the whole point of routing consequence through events.
//
// An event is { type, id?, cause, pos?, t, ...detail }. `t` is seconds of
// game time, stamped here so every emitter agrees.
// ============================================================

const _subs = new Map();   // type -> Set(fn); '*' hears everything
const _log = [];
const LOG_MAX = 200;
let _clock = 0;

export const EventBus = {
    on(type, fn) {
        if (!_subs.has(type)) _subs.set(type, new Set());
        _subs.get(type).add(fn);
        return () => _subs.get(type)?.delete(fn);
    },

    emit(type, detail = {}) {
        const ev = { type, t: _clock, ...detail };
        _log.push(ev);
        if (_log.length > LOG_MAX) _log.shift();
        for (const key of [type, '*']) {
            _subs.get(key)?.forEach(fn => {
                try { fn(ev); } catch (e) { console.error('[EventBus] listener for', type, 'threw', e); }
            });
        }
        return ev;
    },

    /** Advance game time. Called once a frame by the loop. */
    tick(dt) { _clock += dt; },

    /** Forget every listener and event (a new game in the same page: the editor's Play). */
    reset() { _subs.clear(); _log.length = 0; _clock = 0; },

    /** The most recent events, oldest first (debug and QA). */
    recent(n = LOG_MAX) { return _log.slice(-n); },
};

// The event names in use, so a typo is a reference error, not a silent miss.
export const EV = {
    OBJECT_GRABBED:     'ObjectGrabbed',
    OBJECT_THROWN:      'ObjectThrown',
    STRUCTURE_DAMAGED:  'StructureDamaged',
    STRUCTURE_STATE:    'StructureStateChanged',
    PIECE_BROKEN:       'PieceBroken',
    FIRE_STARTED:       'FireStarted',
    FIRE_OUT:           'FireOut',
    OBJECT_HEATED:      'ObjectHeated',
    OBJECT_SOAKED:      'ObjectSoaked',
    WATER_DRAWN:        'WaterDrawn',
    FIRE_FANNED:        'FireFanned',
    WIND:               'Wind',
    EXPLOSION:          'Explosion',
    GROWTH:             'Growth',
    WILD_BURST:         'WildBurst',
    SURGE:              'Surge',
    EARTH_RAISED:       'EarthRaised',
    EARTH_PULLED:       'EarthPulled',
    STONE_CAUGHT:       'StoneCaught',
    IMPACT:             'Impact',          // { x, y, z, speed, mass, element, ground, cause }: a thrown thing's first hard landing
    SPLASH:             'Splash',          // { x, y, z, strength }: water bursting (an orb, a stream let go)
    FORGE:              'Forge',           // { id, to: 'lit'|'cracked', cracks }: an Oruun forge relit, or its heart-stone cracked
    GAUGE:              'Gauge',           // { id, label, value, lo, hi, progress }, or { id, off: true }: a gauge to show (the forge's heat), or hide
    MOBILITY:           'Mobility',        // { kind: vault|surf|slide|dash|slam|launch, on, x, y, z, … }: the elements as ways of moving
    COMBO:              'Combo',           // { kind: wave|cyclone|spear|steam|brick|meteor|obsidian, x, y, z, … }: two elements, or one used in full
    SURGE_COMING:       'SurgeComing',     // { el, secs, x, z }: wild power about to go off
    LANDED:             'Landed',          // { x, y, z, v, k }: the hero's feet down after a fall (k: how hard, 0..1)
    ICE:                'Ice',
    ICE_BROKEN:         'IceBroken',
    FROZEN:             'Frozen',
    MOLTEN:             'Molten',
    LAVA:               'Lava',
    LAVA_COOLED:        'LavaCooled',
    FIRESTORM:          'Firestorm',
    MUD:                'Mud',
    GLIDE:              'Glide',
    FLAME_SPILL:        'FlameSpill',
    DOOR:               'Door',
    ALARM:              'Alarm',
    CHARM:              'Charm',
    LESSON:             'Lesson',
    PLATE:              'Plate',
    TOO_HEAVY:          'TooHeavy',
    LEDGER:             'Ledger',
    STONE_TOUCHED:      'StoneTouched',
    TARGET_DOWN:        'TargetDown',      // { id, cause }: a practice dummy knocked down by a throw (the first time)
    TALK:               'Talk',            // { id, n }: the player talked to someone (the n-th time)    // { id, cracked }: the hero laid a hand on a standing stone
    LANDMARK:           'Landmark',        // { id, name, to, region }: a ruler's hall or the palace brought down by the player
    CREATURE:           'Creature',
    CREATURE_HIT:       'CreatureHit',     // { id, kind, dmg }: the player's element did this much to a creature
    HURT:               'Hurt',
    DIED:               'Died',
    CHECKPOINT:         'Checkpoint',
    WORLD_STATE:        'WorldState',
    SAY:                'Say',             // { who, line, cps }: a line of dialogue going up (who null: taken down)
    MOOD:               'Mood',            // { name, secs }: the light is changing
    SOUND:              'Sound',           // { name, k, x, z }: a sound the story asks for (audio/AudioSystem.js)
    CINEMATIC:          'Cinematic',       // { on }: the camera is the story's (letterbox bars)
    LEARNED:            'Learned',         // { ability, el, name }: the story taught a technique (data/growth.js ABILITIES)
    VENT:               'Vent',            // { id, to: 'erupting'|'cooled'|'sealed', x, y, z }: a magma vent
    RING:               'Ring',            // { id, x, y, z }: the hero flew through a wind ring
    SEAL:               'Seal',            // { id, left, of, kind, broken }: a blow on the Architect's resonance seal
    ROAD_CLOSED:        'RoadClosed',
};
