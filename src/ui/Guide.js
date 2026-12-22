// ============================================================
// GUIDE — the controls, drawn (the title's Controls and the pause menu's)
// ============================================================
//
// What the hand does and what it means, by element. The rules themselves are
// input/Intent.js's; docs/CONTEXT_CONTROLS.md has them in full. A move the
// hero hasn't got yet is shown dim, with where it comes from, when `knows` is given.
// ============================================================

import { ELEMENT } from '../art/Palette.js';
import { icon } from './Icons.js';

// [icon, name, what the hand does, the ability (data/growth.js) or null for always]
const MOVES = {
    You: [
        ['walk', 'Walk', 'Bottom-left thumb. Push further to run.'], ['look', 'Look', 'Drag anywhere there is nothing to take hold of.'],
        ['jump', 'Jump and climb', 'The button, or flick up on the stick. Walk into a ledge to climb it.'], ['talk', 'Talk', 'Tap a person. Tap a door to open it.'],
    ],
    earth: [
        ['touch', 'Lift', 'Touch a stone. It comes to your hand.'], ['flick', 'Throw', 'Flick. The arc shows where it will go.'],
        ['pull', 'Pull', 'Hold the ground a moment, then let go.', 'pull'], ['raise', 'Raise', 'Keep holding: a column. Drag to lean it. Jump as it rises to be launched.', 'raise'],
        ['touch', 'Catch', 'Touch a stone thrown at you. Flick it back, harder.', 'catch'],
        ['surf', 'Earth Surf', 'Running, hold the ground at your feet.', 'surf'], ['raise', 'Tectonic Slam', 'In the air, hold the ground.', 'slam'],
    ],
    water: [
        ['touch', 'Stream', 'Touch water and drag it.'], ['flick', 'Orb', 'Pull the stream hard away. Flick to throw it.', 'orb'],
        ['wave', 'Tidal Wave', 'Two fingers on the water, swept together.', 'wave'], ['surf', 'Tide-Slide', 'Move over water with a stream in hand.', 'slide'],
        ['freeze', 'Ice', 'Streaming, touch yourself with a second finger.', 'freeze'], ['freeze', 'Frost Spear', 'The same while holding an orb. Then flick.', 'spear'],
    ],
    fire: [
        ['touch', 'Take fire', 'Hold still on a flame. It comes away.'], ['flick', 'Throw', 'Flick the fireball.'],
        ['ignite', 'Light', 'Hold still on something that burns.'], ['heat', 'Heat', 'Hold a stone still until it glows. White-hot, it lands as lava.'],
        ['flick', 'Flame Jet', 'Hold on a creature.'], ['flick', 'Flame Dash', 'Fire in hand, swipe quickly from your feet.', 'dash'],
    ],
    air: [
        ['flick', 'Gust', 'Flick outward from yourself.'], ['touch', 'Wind', 'Touch yourself and drag: wind toward your finger.'],
        ['jump', 'Glide', 'Step off somewhere high. Heat below lifts you.', 'glide'], ['jump', 'Air Vault', 'Jump again in the air, then glide.', 'vault'], ['circle', 'Cyclone Pull', 'Draw a circle round yourself. Let go to throw them back.', 'cyclone'],
        ['two', 'Firestorm', 'Holding a fireball, touch yourself with a second finger.', 'firestorm'],
    ],
    Together: [
        ['two', 'Mud', 'Streaming, touch the ground with a second finger. It slows; fire bakes it to a wall.', 'mud'],
        ['wave', 'Steam Veil', 'Water on fire or lava. It blinds, and turns lava to stone you can walk on.', 'steam'],
        ['heat', 'Lava', 'Keep heating a held stone past white: it runs. Thrown, it is a pool of fire.', 'lava'],
    ],
};

/** What the hand does for an ability, in a sentence (the story teaching it). */
export const howTo = id => Object.values(MOVES).flat().find(m => m[3] === id)?.[2] || '';

/** The guide as an element. `knows(ability)` dims what isn't learned yet. */
export function guide(knows = null) {
    const box = document.createElement('div');
    box.className = 'guide';
    for (const [key, list] of Object.entries(MOVES)) {
        const e = ELEMENT[key], sec = document.createElement('section');
        if (e) sec.style.setProperty('--rune', '#' + e.rune.toString(16).padStart(6, '0'));
        sec.innerHTML = `<h3>${e ? icon(key) : ''}<span>${e?.name || key}</span></h3>` + list.map(([ic, name, how, need]) =>
            `<div class="move${need && knows && !knows(need) ? ' later' : ''}">${icon(ic)}<p><b>${name}</b>${how}${need && knows && !knows(need) ? ' <i>Not learned yet.</i>' : ''}</p></div>`).join('');
        box.append(sec);
    }
    return box;
}
