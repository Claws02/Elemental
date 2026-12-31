// ============================================================
// BOOSTS — what you take between two fights, for as long as that tournament or climb lasts (D-062)
// ============================================================
//
// Before every fight after the first, everybody still in it takes one: you pick from three, the computer's fighters
// draw theirs. So no two tournaments go alike, and nobody begins one stronger than anybody else. Coins OPEN more of
// them (`cost`): from then on they can turn up. They never make one stronger, and none can be kept from one to the next.
//
//   says   one plain line, what it does to a fight
//   me     how whoever has it is changed:
//          breath   × how fast it comes back            wind, rest  × how long a move takes, and after it
//          taken    × what a blow does to them          pace, hop   × how fast they run, how high they jump
//          will     a great move begins that full       first       × the first blow they land in a fight
//          low      { at, dmg } × harm below that share of their bar
//          drain    the share of what they do that comes back to them · back: the share of a blow from close by that goes back
//          pair     × what two elements joined do       sub { breath, dmg } × for special moves
//          save     once a fight, instead of going down, that share of their bar
//          echo     every so many moves, one goes twice
//   mv     how their moves are: [{ on: { kind, heft, not }, more, mul, add }]. `on`: which (all of it must fit) · `more`: that many more
//          of it, each doing its share of `worth` times the whole · mul, add: those numbers of the move
// ============================================================

export const BOOSTS = {
    twin:   { name: 'Twin Shots', icon: 'twin', says: 'Whatever you throw goes out as one more.', mv: [{ on: { kind: ['bolt'] }, more: 1, worth: 1.3 }] },
    hands:  { name: 'Fast Hands', icon: 'fast', says: 'Every move is made in two thirds of the time.', me: { wind: 0.66, rest: 0.84 } },
    lungs:  { name: 'Deep Breath', icon: 'air', says: 'Your breath comes back half as fast again.', me: { breath: 1.5 } },
    skin:   { name: 'Thick Skin', icon: 'shield', says: 'Every blow does a sixth less to you.', me: { taken: 0.84 } },
    ember:  { name: 'Burning Touch', icon: 'fire', says: 'All you hit with, except water, sets them on fire.', mv: [{ on: { not: 'water' }, least: { burn: 2.2 } }] },
    feet:   { name: 'Light Feet', icon: 'jump', says: 'You run faster and jump higher.', me: { pace: 1.2, hop: 1.22 } },
    head:   { name: 'Head Start', icon: 'great', says: 'Your great move begins every fight half full.', me: { will: 0.5 } },
    blood:  { name: 'First Strike', icon: 'one', says: 'The first blow you land in each fight does double.', me: { first: 2 } },
    stand:  { name: 'Last Stand', icon: 'low', says: 'With a third of your health left, you hit almost half as hard again.', me: { low: { at: 0.34, dmg: 1.45 } } },
    // To be opened, cheapest first.
    heavy:  { name: 'Heavy Hitter', icon: 'earth', cost: 80, says: 'Your heavy moves hit harder and throw them further.', mv: [{ on: { heft: ['heavy'] }, mul: { dmg: 1.32, push: 1.4, up: 1.15 } }] },
    wall:   { name: 'Strong Guard', icon: 'shield', cost: 100, says: 'Your walls and guards last twice as long.', mv: [{ on: { kind: ['wall', 'guard'] }, mul: { secs: 2 } }] },
    wide:   { name: 'Wide Reach', icon: 'wide', cost: 120, says: 'Bursts, sweeps, waves and circles reach a third further.', mv: [{ on: { kind: ['burst', 'sweep', 'wave', 'zone', 'pillar', 'rain'] }, mul: { r: 1.3, reach: 1.3, len: 1.3, wide: 1.3 } }] },
    thief:  { name: 'Life Thief', icon: 'heart', cost: 140, says: 'An eighth of the harm you do comes back to you as health.', me: { drain: 0.125 } },
    homing: { name: 'Homing', icon: 'homing', cost: 160, says: 'What you throw turns after them.', mv: [{ on: { kind: ['bolt'] }, least: { seek: 4.5 } }] },
    thorns: { name: 'Thorns', icon: 'thorns', cost: 180, says: 'Whoever hits you from close by takes a third of it back.', me: { back: 0.34 } },
    spark:  { name: 'Easy Spark', icon: 'lightning', cost: 200, says: 'Special moves take half the breath, and hit harder.', me: { sub: { breath: 0.5, dmg: 1.2 } } },
    bond:   { name: 'Bond', icon: 'two', cost: 220, says: 'Two elements joined do two thirds more.', me: { pair: 1.67 } },
    echo:   { name: 'Echo', icon: 'echo', cost: 260, says: 'Every third move you make goes twice.', me: { echo: 3 } },
    save:   { name: 'Comeback', icon: 'heart', cost: 300, says: 'Once a fight, instead of going down, you get a fifth of your health back.', me: { save: 0.2 } },
};
export const BOOST = {
    picks: 3,                                   // to choose from
    climb: { from: 4, every: 4 },               // the climb: from that floor on, whoever is on it has one, and one more every so many floors
    close: 4,                                   // m: "from close by"
    echo: ['bolt', 'wave', 'lash', 'pillar', 'cone', 'sweep', 'rain'], after: 0.3,          // what can go twice, and how long after
    even: 40,                                   // coins, for beating whoever knocked you out last (data/purse.js)
};
/** Those anybody has from the beginning. */
export const FREE = Object.keys(BOOSTS).filter(k => !BOOSTS[k].cost);
