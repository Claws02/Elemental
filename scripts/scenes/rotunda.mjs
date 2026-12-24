// ============================================================
// Builds scenes/rotunda.json: the Great Rotunda, under Halcyra's palace, and
// the end of the story. An Oruun hall older than the lake: a ring of pillars
// under a stopped sky, four plinths with the wedges cut from the stones, and
// Master Thessaly. Entered from Halcyra by the story, not by a road.
//   node scripts/scenes/rotunda.mjs
// ============================================================
import fs from 'fs';
import { Land, Dresser, smooth, scene } from './lib/region.mjs';

const SEED = 91, R = 21, FLOOR = 6;
const L = new Land(120, 2, SEED);
L.shape((x, z) => FLOOR + smooth(R + 5, R + 12, Math.hypot(x, z)) * 9);       // a bowl cut into rock
L.flatten(0, 0, R + 4, FLOOR, 1);
L.paintCircle(0, 0, 60, 'basalt'); L.paintCircle(0, 0, R + 3, 'cobble'); L.paintCircle(0, 0, 7.5, 'glass');
const S = new Dresser(L, SEED);
const ring = (n, r, off, f) => { for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + off; f(Math.cos(a) * r, Math.sin(a) * r, a, i); } };
S.add('Start', 'spawn', 0, 18, Math.PI, { name: 'start' }, 1);
ring(28, R + 3.4, Math.PI / 28, (x, z, a, i) => S.add(`Wall_${i + 1}`, 'town_wall', x, z, -a - Math.PI / 2, { length: (R + 3.4) * Math.PI * 2 / 28 + 0.5, height: 9, style: 'whitestone', seed: i }, 1));
ring(14, R - 1.5, Math.PI / 14, (x, z, a, i) => { if (z < R - 6) S.add(`Pillar_${i + 1}`, 'pillar', x, z, 0, { height: 8.5, broken: i % 5 === 2, seed: i }, 1); });
// The four wedges, each on a plinth of its own stone: what he took, and from where. (Veyra's he only loosened.)
[['Watchstone', 1], ['Tidestone', 2], ['Kilnstone', 3], ['Windstone', 4]].forEach(([id, i]) => { const a = i * Math.PI / 2 + Math.PI / 4; S.add(`${id}_Wedge`, 'standing_stone', Math.cos(a) * 15.5, Math.sin(a) * 15.5, Math.atan2(-Math.cos(a), -Math.sin(a)), { height: 2.4, chiselled: true, cracked: true, seed: 50 + i }, 1); });
S.add('First_Seal', 'standing_stone', 0, -14.5, 0, { height: 4.6, seed: 77 }, 1);
// All four to hand: water, fire, stone (and the air).
[[-11, 4], [11, 4], [-9, -10], [9, -10]].forEach(([x, z], i) => S.add(`Rotunda_Pool_${i + 1}`, 'basin', x, z, 0, { seed: 60 + i }, 1));
[[-13, -2], [13, -2], [-6, 14], [6, 14]].forEach(([x, z], i) => S.add(`Rotunda_Fire_${i + 1}`, 'brazier', x, z, 0, { seed: 60 + i }, 1));
[[-6, 6], [6, 6.5], [-8, 0], [8, -1], [-3, 10], [3.4, 10], [-5, -8], [5, -8]].forEach(([x, z], i) => S.add(`Rotunda_Stone_${i + 1}`, 'rock', x, z, i, { radius: 0.42, seed: 70 + i }, 1));
S.add('Thessaly', 'npc', 0, -7, 0, { name: 'Master Thessaly', look: 'thessaly', role: 'idle' });
S.add('Architect', 'creature', 0, -7, 0, { species: 'architect', count: 1, spread: 0, aggressive: true, elite: false, tier: 'always', hidden: true });
// Whoever came: round the south wall, out of the way of it.
const ally = (id, name, look, x, z, showWhen) => S.add(id, 'npc', x, z, Math.PI, { name, look, role: 'idle', showWhen }, 1);
ally('Isolde', 'Isolde Marr', 'isolde', -2.6, 18.6);
ally('Bram', 'Bram', 'bram', 2.6, 18.6);
ally('Corvane', 'High Lantern Corvane', 'corvane', -5.4, 18);
ally('Nerys', 'Nerys', 'tidekeeper', 5.4, 18, 'act2.saltmere');
ally('Vorn', 'Forge-Queen Talia Vorn', 'vorn', 8, 17, 'ally.emberwall=pledged');
ally('Kestrel', 'Kestrel', 'kestrel', -8, 17, 'ally.skyreach=given');
ally('Varn', 'Varn', 'stonebound', 10.4, 15.6, 'ally.stonebound');

const flag = (name, is) => ({ flag: { name, ...(is ? { is } : {}) } });
const boss = name => ({ signal: { obj: 'Architect', name } });
const script = {
    id: 'Rotunda', speaker: 'Thessaly', face: 'Thessaly', flags: {},
    reactions: [
        { on: 'creature', match: { species: 'architect', to: 'open' }, count: 'opened', throttle: 6, cycle: true, lines: [['@Isolde It’s broken! The light’s gone! NOW!'], ['@Bram Hit him! Hit him while he’s down!'], ['@Isolde Again! It’s open again!']] },
        { on: 'combo', count: 'combos' },
        { on: 'stoneCaught', count: 'caught' },
    ],
    steps: [
        { id: 'enter', do: [{ mood: { name: 'rotunda', secs: 0 } }, { setFlag: { name: 'act5', value: 'begun' } }, { cam: [{ from: [9, 7, 17], to: [4, 4, 9], look: [0, 3, -8], secs: 7 }, { from: [-3.4, 1.9, -1.6], to: [-2.2, 1.8, -3.2], look: 'Thessaly', secs: 7 }] }],
          say: ['@Thessaly You’ve his satchel. Then he’s dead. …I had hoped to be wrong about that.', '@Thessaly He was the best of them, you know. He asked why, and he could never leave it alone.', '@you You cut the stones. You burned the East District. You put my face on it.', '@Thessaly Yes.',
                '@you Veyra’s isn’t here. You cut that one too.', '@Thessaly Veyra’s I only loosened. A stone about to go will ring, and only a Conduit can hear it. How else was I to find you? You didn’t know yourself.',
                '@Bram People LIVE there.', '@Thessaly I know. I chose the smallest town on the map. I want you to understand that I was careful.'],
          until: { talking: false } },
        { id: 'why',
          say: ['{act4.vow|why=@you I said I’d ask you why.|*=}',
                // The camp at the Cistern: the old man with the blanket, and what you told him.
                '{camp.answer|0=|*=@Thessaly We’ve met. You wouldn’t know me with the mask on. You put my fire out, and your friend gave me a blanket.}', '{camp.answer|0=|*=@Bram …That was MY blanket.}',
                '{camp.answer|honest=@Thessaly I asked if it ever gets away from you, and you told me the truth. They never do. I walked all night, wishing you’d lied.|learning=@Thessaly I asked if it ever gets away from you. “I’m learning,” you said. She said that, too.|back=@Thessaly I asked if it ever gets away from you, and you asked me the same. Nobody had. It does. I’d been lighting a lamp to read by.|*=}',
                '@Thessaly I was nine when a Conduit came through my town. Kind, everybody said so. Lovely hands. She sneezed, and I had no town.', '@Thessaly I don’t hate you. I have read about forty of you, and every one was good, and every one ended in a field like that.',
                '@Thessaly So I learned to open the lid they all put on it, and what to do once it’s open. Four wedges, one seal, one person who carries all four to turn the key. And then no one ever carries anything again. The world goes quiet. Children grow up.'],
          choices: [
              { label: 'You could have asked.', flag: { name: 'rotunda.said', value: 'asked' }, say: ['@Thessaly I did ask. I asked the last one. She said she’d be careful.'] },
              { label: 'Cael learned to be careful. You taught him.', flag: { name: 'rotunda.said', value: 'cael' }, say: ['@Thessaly And who killed him?', '@Thessaly …That was cruel. It was also the whole of my argument.'] },
              { label: 'You’ve got all four in you too.', flag: { name: 'rotunda.said', value: 'saw' }, say: ['@Thessaly From the wedges. Borrowed. It burns like swallowing a lamp. I shall be very glad to put it down.'] },
          ] },
        { id: 'stand', do: [{ checkpoint: true }, { hide: ['Thessaly'] }, { reveal: ['Architect'] }, { sound: { name: 'resonance', k: 1 } }, { shake: 0.8 }, { learn: ['pull', 'raise', 'catch', 'steam', 'wave', 'cyclone', 'spear', 'slam', 'freeze', 'firestorm'] }],
          say: ['@Thessaly Stand in the circle, child. It won’t hurt for long.', '@Bram They said NO!'],
          objective: 'Break his seal: two elements together, or one in full', mark: 'Architect', fight: ['Architect'],
          waiting: [
              { when: { time: 8 }, do: [{ hint: 'His seal shrugs off plain force. Steam, ice, a wave, a cyclone, a slam, or his own stone caught and thrown back: each breaks a rune.' }] },
              { when: { time: 34 }, say: ['@Isolde It flickers when you use two at once! And never the same trick twice!'] },
              { when: { all: [{ time: 60 }, { not: { count: { name: 'caught' } } }] }, say: ['@Bram He’s throwing rocks! You LOVE rocks! Catch one!'] },
              { when: { all: [boss('phase2'), flag('ally.emberwall', 'pledged')] }, say: ['@Vorn Ember Guard! Shields up! He’s bringing fire. Show him whose it is!'] },
              { when: { all: [boss('phase2'), { not: flag('ally.emberwall', 'pledged') }] }, say: ['@Thessaly Good. Water, then. And fire. You see how quickly it stops being simple?'] },
              { when: boss('phase2'), do: [{ checkpoint: true }, { mood: { name: 'embernight', secs: 12 } }] },
              { when: boss('phase3'), do: [{ mood: { name: 'rotunda', secs: 8 } }, { shake: 0.7 }], say: ['@Thessaly All of it, then! ALL of it! Do you see what you ARE?'] },
              { when: { all: [boss('phase3'), flag('ally.skyreach', 'given')] }, say: ['@Kestrel The big wind follows you, so lead it! Make it chase you round him!'] },
              { when: { all: [boss('phase3'), flag('ally.stonebound')] }, say: ['@Varn Stone stops the wave and the flame both! Raise it, and stand behind!'] },
          ],
          until: boss('yielded') },
        { id: 'kneel', do: [{ mood: { name: 'dawn', secs: 14 } }, { sound: { name: 'shatter', k: 1 } }, { hide: ['Architect'] }, { reveal: ['Thessaly'] }, { cam: [{ from: [3.4, 1.7, -1.5], to: [2, 1.4, -3.4], look: 'Thessaly', secs: 6 }] }],
          say: ['@Thessaly …Well.', '{rotunda.said|asked=@Thessaly You said I might have asked. So I’m asking. Finish it, or put it down. I can’t carry it any longer.|*=@Thessaly Go on, then. Finish the argument. Be what I said you were.}'],
          choices: [
              { label: 'No. You’re going to answer for it.', flag: { name: 'ending.thessaly', value: 'spared' }, say: ['@Thessaly To whom?', '@you To everyone. One at a time.', '@Thessaly …Cael would have said that. In exactly that voice.'], do: [{ ledger: { tally: 'spared', add: 1 } }] },
              { label: '(Walk past him.)', flag: { name: 'ending.thessaly', value: 'left' }, say: ['@Thessaly You’ve nothing to say to me?', '@Bram I think that was it.'] },
          ] },
        // The last thing: the seal, and all four of you.
        { id: 'seal', do: [{ checkpoint: true }, { do: { obj: 'First_Seal', action: 'wake' } }], objective: 'Put your hand on the first seal', mark: 'First_Seal', until: { signal: { obj: 'First_Seal', name: 'touched' } } },
        { id: 'choice', do: [{ sound: { name: 'resonance', k: 1 } }, { cam: [{ from: [2.4, 2.2, -8], to: [1.2, 1.8, -10.6], look: 'First_Seal', secs: 8 }] }],
          say: ['@Isolde It’s waiting for you. It’s waiting to be told.', '@you It’s not a lock. Cael was right. It’s a lid. They put it on because they were frightened, and it’s been cracking ever since.'],
          choices: [
              { label: 'Mend it. Give back what was taken, stone by stone.', flag: { name: 'ending.choice', value: 'mend' }, say: ['@you It kept them safe for a thousand years. It just needs somebody to look after it. Somebody who’s been careless, and remembers.'] },
              { label: 'Break it. No more lids. Teach them instead.', flag: { name: 'ending.choice', value: 'break' }, say: ['@you Everyone will have a bit of it. And somebody will have to teach them. Earth first. It waits for you to finish thinking.'] },
          ] },
        { id: 'end', do: [{ sound: { name: 'bell', k: 1 } }, { shake: 0.6 }, { mood: { name: 'golden', secs: 7 } }, { grant: { el: 'earth', track: 'control', amount: 0.1 } }, { cam: [{ from: [0, 2.4, -6], to: [0, 11, 13], look: 'First_Seal', lookTo: [0, 2, 0], secs: 11 }] }],
          say: ['{bram.stay|promise=@Bram You said you’d come back for me. I got tired of waiting.|*=}', '@Bram Is it over?', '{veyra.tone|earnest=@you It’s morning. Come on. I owe you the first bread off Mira’s cart.|*=@you It’s morning. Come on. You owe me a dance.}'],
          until: { all: [{ talking: false }, { time: 8 }] }, then: { do: [{ setFlag: { name: 'act5', value: 'done' } }, { ending: true }] }, next: 'credits' },
        { id: 'credits', until: { time: 1e9 } },
    ],
    card: null,
};
script.talk = {
    Bram: [{ say: [['I came down off that mountain in one day. My knees are never going to forgive you.'], ['{bram.stay|lucky=You said they were lucky to have me. I told them. They said they’d get back to me.|honest=You’ve done it without him. I said you had been. I didn’t want to be right like this.|*=He’d have hated this room. He’d have wanted to measure it.}']] }], Isolde: [{ say: [['I brought a pen. I don’t know why I brought a pen.']] }],
    Corvane: [{ say: [['I ought to be the one who does this. I find I’m glad I’m not.']] }], Nerys: [{ say: [['Cael paid for my supper once. I never paid him back.']] }],
};
const out = { ...scene('rotunda', 'Halcyra · the Great Rotunda', L, S, { region: 'capital', mood: 'rotunda', far: 90 }), script };
fs.writeFileSync('scenes/rotunda.json', JSON.stringify(out, null, 1) + '\n');
console.log('rotunda:', S.objects.length, 'objects');
