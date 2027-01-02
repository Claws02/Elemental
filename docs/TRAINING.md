# The Training Arena

A separate place to try new controls and moves before the game takes them. **Title → Arena → Training**, or `?scene=training`. Nothing in it changes any other scene: `main.js` loads `src/training/` for this scene only. Nothing is saved but the setup and the results.

## How to fight there

| Do | What happens |
|---|---|
| Tap an enemy | Locked on: the camera keeps them ahead, and the motions below are your moves |
| Tap another enemy · tap the crosshair (above Jump) | That one instead · the next one round |
| Hold the crosshair | Targeting off: the regular controls for everything, fights too, as in the story. Again: on. It is remembered |
| Right thumb, anywhere: **tap / swipe up / swipe sideways / circle** | Fire / Earth / Water / Air |
| **Swipe down** | The element you used last, coming down |
| Keep the thumb down after a stroke and **drag** | You lead what you sent: across, up, slower, back. Let go: it turns in at them |
| Keep the thumb down after any of them, **still** | That element kept up: jet, stone after stone, stream, cyclone. Drag to aim it |
| **How you swing**: slow, flicked, long, short, leaned | The same move made harder, quicker, bigger, tighter, or round from that side (below) |
| **Hold still till it sparks**, then any of these | Special moves: lightning, ice, lava, crystal. Let go for the tap, or swipe, or draw the circle. More breath (below) |
| Any move, then **hit** with a different element within 5 s | They combine (eighteen ways). The first need not land. The element waiting circles you, and the list shows what each motion would make: *Water Whip → Freeze* |
| Nobody locked on | The game's own controls, unchanged |

Swiping up on the left thumb jumps as well, so the right one stays free.

**Lessons** (the match → Lessons) teach whichever element is chosen, or all four: every move on its list, how to lead one, the held one, how to stop what falls on you, how to meet it in the air, how to answer a shot, how to get out of ice, and what your own wall makes. They are built from the move lists, so a new move is taught as soon as it exists. Your partner throws what a step needs, slowly, and the card says *now!* Any step can be skipped, and *Start at* in the match goes straight to a chapter.

## What a stroke means (D-036)

The way your thumb goes is the way the element goes. **Tap**: straight at them. **Up**: it rises. **Sideways**: it sweeps across. **Circle**: it goes round. **Down**: it comes down. The left thumb says how: **still**, the plain move; **toward**, you go with it; **back**, it defends you; **in the air**, the move made from above.

| | still | toward | back | in the air |
|---|---|---|---|---|
| Fire tap | Fireball | Flame Dash | Backdraft | Dragon Breath |
| Fire up | Flame Pillar | Rising Fist | Fire Wall | Rocket Jump |
| Fire side | Flame Whip | Wheel of Fire | Fire Fan | Twin Crescents |
| Fire circle | Ring of Fire | Ember Burst | Flame Cloak | Fire Swarm |
| Fire down | Meteor | Axe Kick | Fire Rain, as a curtain | Inferno |
| Earth tap | Stone Shot | Stone Ram | Gravel Spray | Stone Javelin |
| Earth up | Boulder | Fissure | Stone Wall | Stepping Stone |
| Earth side | Swinging Stone | Rolling Boulder | Mud Pit | Shard Fan |
| Earth circle | Sinkhole | Quake | Stone Armour | Orbiting Stones |
| Earth down | Falling Stones | Rock Fist | Stone Slide | Earth Slam |
| Water tap | Water Bolt | Water Drill | Water Cannon | Ice Spears |
| Water up | Geyser | Tidal Wave | Healing Spring | Waterspout |
| Water side | Water Whip | Wave Ride | Mist Veil | Water Sickle |
| Water circle | Whirlpool | Ice Ring | Water Shield | Bursting Orb |
| Water down | Waterfall | Splash Kick | Undertow | Downpour |
| Air tap | Air Bullet | Palm Strike | Backstep Shot | Gust |
| Air up | Lift | Rising Gale | Wind Leap | Updraft |
| Air side | Wind Blade | Slipstream | Crosswind | Blade Storm |
| Air circle | Whirlwind | Rush Past | Deflect | Eye of the Storm |
| Air down | Downburst | Leap Strike | Pressure | Falling Gale |

**How you swing** (`Swing.js`, numbers `SWING`, D-038). An ordinary stroke makes the move on the list. The rest is read from the same stroke, as a hand would mean it:

| Your thumb | in the body | makes |
|---|---|---|
| **Slow**, drawn; a tap pressed a little longer | your weight behind it | **hard**: slower to make, +30% harm, shoves more, more breath. Enough to knock a move out of their hands |
| **A flick** | the arm alone | **quick**: out sooner, less breath, less harm |
| **Long** · short | a wide swing · a close one | reaches and spreads, thinner · tight, stronger where it lands. A long swipe up raises a taller wall and jumps higher |
| **A wide circle** · a small one | arms out · arms in | as wide as you drew it, thinner · tight, stronger |
| Up or down, **leaned** aside | thrown from that side | a shot bows out that way and hooks in; the ground splits round from there; a pillar throws them that way; what falls lands there; a leap goes there |
| Sideways, **rising** | an uppercut, an overhand | goes over a wall, and lifts them |
| Sideways, **falling** | a sweep at the legs | slows them. In the air, it goes under them |
| Sideways, going with it | a hook | you swing out to that side and come in from it |
| **Which way round** a circle went | the way you turn | the whirl, the pull, the stones round you and Rush Past go that way |

Harm a second comes out within 10% either way, so hard and quick are a choice and not a ladder. *Ordinary* is your own: it follows how fast you usually are, within bounds. The line under the move's name says what was read (*hard, from the right*), and the stroke on screen is drawn as heavy. The other fighters swing too, by how good they are, and it shows: a hard one gathers longer and bigger, a leaned one on the side it will come from. Setup → *Does how you swing change the move?* turns it off.

Every one of the eighty was held against what a body would do to make it (2026-12-24). Which stroke makes which move was right already. These were not, and are now: a whip curled to either side by chance; Wave Ride and Slipstream went straight from a sideways stroke; Wheel of Fire too; Rush Past took the same shoulder whichever way you circled; whirls and stones always turned one way, and pulled the other; a fan of shards left the hand all at once.

**Leading it** (`Steer.js`, numbers `STEER`). The stroke is over when it turns a corner, or stops a moment and goes on.

| What you sent | follows your thumb |
|---|---|
| A shot | bends, lifts, stops, comes back; flies slower while led |
| A wave, a wheel, a rolling boulder | turns; slows and comes back |
| Something falling, a ring, a pillar still gathering | drifts, slides |
| A wall just raised, an Ice Ring | goes on along the line you draw (D-045) |
| A whip | is kept going, and swung: it strikes again, for less |
| A breath | is turned, once |
| You (rushing, leaping, diving) | turn, climb, drift |

**One after another** (`Chains.js`, numbers `CHAIN`, `FINISH`), on top of the pairs and the walls below:

| Do | Makes |
|---|---|
| Throw them up, then swipe down before they land | **Spike**: driven into the ground |
| Circle, then tap | **Closing Ring**: the ring round them shuts |
| Sideways, then sideways the other way | **Return Cut**: harder, and the first one comes back too |
| A pair, then swipe down within 3 s | Freeze → **Shatter** · Firestorm → **Fire Tornado** · Lava → **Eruption** · Steam → **Scalding Rain** · Mud → **Swallowed** · Sandstorm → **Buried** |

The list on screen names the one you could make now, beside its stroke.

## Special moves: lightning, ice, lava, crystal (D-050, D-051)

Each element turns into one other thing, and there is one way to ask for it, with no button: **hold your thumb still until it sparks, then make your move**. Let go, and it is the special tap; swipe or circle, and it is that stroke's. The same five strokes, and how you stand doesn't matter.

| The thumb comes down and | What it is |
|---|---|
| moves, or lets go, at once | the ordinary move |
| rests a moment, then moves (before the spark) | a tap you lead, as before |
| rests about a third of a second (`SPECIAL.holdMs`) | **it sparks**: a ring closes round the thumb and lights up, your hands glow, it ticks, and the list on the screen turns into the special moves |
| then swipes, circles or lets go | the special move of that stroke. The wait doesn't count towards how hard it was swung |
| or goes on resting (`SPECIAL.waitMs` more) | the element kept up, as before. Without breath for a special one that comes at once, as it used to |

A thumb on a standing stone takes hold of the stone, and never sparks.

| | Lightning (from air) | Ice (from water) | Lava (from fire) | Crystal (from earth) |
|---|---|---|---|---|
| Is | there at once; jumps to whoever is near | cold that adds up until they freeze | ground that burns where you left it | sticks in them, and breaks on the next hit of anything else |
| tap | Lightning Bolt | Ice Lance | Lava Ball | Crystal Darts |
| up | Rising Bolt | Glacier | Little Volcano | Crystal Bloom |
| side | Sweeping Arc | Ice Skate | Lava River | Mirror Wall |
| circle | Storm Ring | Blizzard | Lava Moat | Crystal Cage |
| down | Thunderbolt | Great Icicle | Lavafall | Crystal Rain |

**They take more breath**: 1.6 times what a move of that weight does, and you need three tenths of a breath to begin one (`SPECIAL`). With less than that there is no spark, and the ring round the crosshair flashes.

**Water carries lightning**: on somebody wet it does a quarter more, holds them a moment, and jumps twice as far.

**Any two of the eight make something**, whichever comes first, and a swipe down ends it:

| Hit with one, then the other | Makes | Swipe down |
|---|---|---|
| Air + Lightning | Thunderclap | Thunderfall |
| Water + Ice | Deep Freeze | Shatter |
| Fire + Lava | Magma Burst | Eruption |
| Earth + Crystal | Geode | Crystal Crush |
| Water + Lightning | Live Water | Thunderfall |
| Earth + Lightning | Glass Spikes | Thunderfall |
| Ice + Lightning | Thundercrack | Thunderfall |
| Crystal + Lightning | Prism | Thunderfall |
| Lava + Lightning | Ash Storm | Thunderfall |
| Ice + Lava | Black Glass | Shatter |
| Crystal + Ice | Diamond Dust | Crystal Crush |
| Crystal + Lava | Crystal Bomb | Crystal Crush |

Any other pair is what their elements make: ice and fire, Steam. So somebody with one element has a pair of their own now.

**Bots** use them too: a normal one for about a fifth of its moves, a hard one a quarter, an easy one hardly ever.

**Strokes that did not fit** were mended at the same time: Wind Blade and Twin Crescents come round from the side, Mud Pit runs across the way you swipe, Bursting Orb goes round, Stone Slide leaves a stone falling where you stood, and Water Shield (a circle) and Mist Veil (sideways) traded places.

## Your own moves (D-042)

Title → Arena → *My Movesets*, or *My moves* on any screen before a fight, online too (D-069). Touch a stroke, touch a move, and the stroke does it however you stand.

*Fine tune* is a move for each way to stand: every stroke is a row, every way to stand a column, and what is in the box is what that swipe does. Touch a box, and what else it could be is beside it; touch one, and it is there.

- **What can go in a box:** the six or seven moves that element has for that stroke: the four of the usual list and the new ones. Never one of another stroke: up still rises, a circle still goes round. A dive only from the air.
- **The stroke's own name** (far left) gives it to another of your elements. If one would be left without a stroke, they trade.
- **Up to eight sets**, each with a name and its own elements, saved as you go. *New*, then one ready made: *The usual*, *Up close*, *From afar*, *Hard to hit*, *Surprise me*. *Try it* is on three who never hit back.
- *Same as you* fights with your set. Other bots bring some new moves of their own, more the better they are. The Lessons teach the usual list.

| | Fire | Earth | Water | Air |
|---|---|---|---|---|
| **Tap** | Split Flame · Waiting Embers | Skipping Stone · Splitting Rock | Siphon · Waiting Ice | Wind Needle · Drawn Breath |
| **Up** | Fire Walk · Fire Lob | Stone Teeth · Catapult | Geyser Row · Lobbed Orb | Dust Devils · Vanish |
| **Sideways** | Returning Crescent · Twin Wheels | Returning Disc · Grinding Stones | Riptide · Crossing Waves | Returning Wind · Crossing Gales |
| **Circle** | Ember Trap · Pinwheel | Stone Grip · Buried Trap | Frost Trap · Breaker | Caught Breath · Blade Ring |
| **Down** | Creeping Rain · Ember Stomp | Boulder Drop · Ground Stomp | Hail · Dragging Kick | Hammer Row · Implosion |

What they do that the others don't: **split** on the way · **come back** through whoever is in between · **skip** along the ground, under a jump · **wait** over your shoulders, then go one by one · **lie there** until somebody steps on them (they glint, and a ring of light goes out from them; the one who laid it can walk over it) · **walk** from you to them and one past · come **from both sides** · **drain** · **hide** you · **pull** (a push the other way).

**Seven that do something no other does (D-046, `Tricks.js`):**

| | On | What happens |
|---|---|---|
| Slow Fuse | fire, tap | A spark sticks to them, spits faster and faster, and goes off a second later wherever they are by then. |
| Burning Double | fire, circle | You slip away out of sight. A burning you stands there; the computer goes for it, and it bursts on whoever comes near. |
| Called Stone | earth, tap | Comes up out of the ground behind them and flies to your hand, through them. |
| Burrow | earth, down | You are under the ground: nothing finds you there. You come up beneath them. |
| Rain Cloud | water, up | Hangs over them, goes where they go, and soaks them. Ice after it freezes them. |
| Water Tether | water, sideways | A rope between you, five metres long, that pulls them back. It snaps at the end. |
| Second Wind | air, tap | Your last move once more, at 85%, whatever it was. |

## What else the thumb can take hold of (D-045)

**Take theirs.** Put your thumb on what they threw while it is in the air. It is yours, and hangs there.
- Move, and it goes with your thumb: up the screen is further away. Drag it onto somebody and it strikes them. Let go, and it flies at whoever threw it.
- Anything can be taken: a shot of any element, a boulder rolling, a wave, what falls from the sky. What was thrown together comes together.
- A dashed ring shows what you can take. It uses breath while you hold it; hurt badly or frozen, you drop it.

**Draw it.** Make a wall (stone, fire, wind) or an Ice Ring, keep your thumb down, and draw. It goes on from its end along your line, 13 m at most: up is away from you. Round them, across their way, back round yourself.
- Each step is a piece of the same wall with a third of its strength. Stone coming up under somebody throws them aside. Ice catches whoever stands there, once, and leaves the ground slick.

**Bring down a stone.** Rest your thumb on one of the standing stones until it shakes. Drag to point it: marks on the ground show where it will lie. Let go. **Only with earth among your elements** (all four has it): stone answers to nobody else.
- Whoever is under it is struck down (40). Two blocks lie there and two roll on across the ring, 34 and 27 m, slowing to a stop. They stop shots and people for the rest of the round. Five stones in a round, whoever brings them down. A tap on one is still a tap.

**Where:** `Take.js`, `Drawn.js`, `Topple.js`, and TAKE, DRAW, TOPPLE in `data/training.js` (every number).

## Great moves (D-043)

Right above the crosshair is a sign, of whatever element you used last. Hitting, being hit and answering fill it. Whole, it lights up:

1. **Press it.** Something far bigger than you rises.
2. **Drag.** It goes where your thumb goes, from wherever the thumb is on the screen.
3. **Let go.** It comes down there. (After six and a half seconds it does so by itself.) It is by the edge of the screen, so to that side the whole reach fits in the room there is.

| | What it is | While you lead it | Let go | What it leaves |
|---|---|---|---|---|
| Earth | **The Mountain's Hand** | rakes the ground, takes hold of the first it meets and lifts them; the next are knocked flying | a fist, from above | the fist, to stand behind (24 s), in the dent it made |
| Water | **The River Wakes** | a serpent; whoever it runs through goes along inside | up, over, and head first into the ground | the ring under water, with waves (16 s); ice freezes it as it stands |
| Fire | **Second Sun** | hangs over the ring; where it looks, the ground melts | it falls | a crater, with melted stone in it |
| Air | **The Walking Storm** | takes up people, crates and stones | throws all of it the way it was going | air that carries whoever steps in up (12 s) |

- **It takes things up.** Lead a storm over fire: a Firestorm. Over water: a Waterspout. The hand over fire: a Molten Hand. The river over ice: a Winter River, which freezes where it breaks.
- **Two can meet.** Bring yours between you and theirs. The elements settle it, and which came harder.
- **You stand still while you lead it.** Struck for 18, you lose it. That is the way to stop theirs; so is running, a ride, a guard, or your own.
- It takes a while: about a minute of hard fighting, two if you hang back, and it goes with you from round to round. The ring round it is marked in thirds, and each is told by a chime. In Practice it fills by itself in 25 seconds. A bot keeps a whole one for a while (normal 4 to 14 s, hard 2 to 8 s), then raises it at its first free moment, and not at you while you are out past the stones.
- It shows on whoever has it: motes drawn up past them from a third on, and two bands of their element going round them once it is whole.
- Until it is whole it takes no finger, and its flare never does: a stroke over or beside it is still a stroke.

**Where:** `Great.js` (what they do), `GreatLook.js` (how they are drawn), `Terrain.dent` and `mend` (the ground), GREAT in `data/training.js` (every number). A new round puts the ground back.

**Limits, tried and not assumed** (this machine, one core; a phone is slower):

| What might not work in a browser | What was measured | So |
|---|---|---|
| Digging the ground in the middle of a fight | rebuilding that piece of floor: 9 ms, most of a frame | only the corners it reaches are moved, drawn and solid alike: 0.3 ms. The craters are real |
| Water that is water, all over the ring | a height for every half metre, each pulling on the next: 0.2 ms a frame | real waves, that cross and come back |
| The serpent made of real drops that push on each other | 1500 drops: 5.1 ms a frame, 3000: 14.6. A frame is 16.7, and 3000 are still too few to look like water | that one is a real limit. One skin over the way its head went, lit as deep water: 0.1 ms |

Not tried, because it can't be here: a real phone's graphics chip, and its warmth after ten minutes.

## A move takes time

| | light (bolt, whip, leap) | middling (rush, cone, pillar, rain, wall, guard) | heavy (wave, burst, anything big) |
|---|---|---|---|
| Wind-up, the element gathering in the hand | 0.12 s | 0.22 s | 0.4 s |
| Rest before the next | 0.5 s | 0.68 s | 0.95 s |
| Breath | 17% | 23% | 32% |

- **Breath** is the ring round the crosshair: about a fifth of it comes back each second. The same move again within 3 s uses half as much again, and more each time after (up to three times); a move of another element uses a little less. Answering a blow (blocked, met, returned, or knocked out of their hands) gives back 30%. Out of it, everything is 1.7 times slower until a third is back. Nothing is ever refused.
- A held motion lasts as long as the breath: a little over three seconds. By hand, a throw, a gust and a steady stream use it too.
- Struck hard while winding up, you lose the move. So do they. **What is coming shows in the body, and in where the element gathers** (`WINDUP`, `GATHER`): one arm cocked back, something straight at you; low with the hands to the ground, up out of it; both hands at one hip, across, from that side; arms wide and turning, round; arms back over the head, down on you. Leaning in, they are coming with it; leaning back, it is a guard. Afterwards the body follows through the same way, for you and for them. No rings mark it, unless asked for (Setup).
- A motion made while resting is kept, up to 0.9 s, as you meant it: one begun in the air is still the air move.

| Either order | Makes |
|---|---|
| Circle + sideways (Air, Water) | Freeze |
| Circle + tap (Air, Fire) | Firestorm |
| Swipe up + tap (Earth, Fire) | Lava |
| Sideways + tap (Water, Fire) | Steam |
| Sideways + swipe up (Water, Earth) | Mud |
| Circle + swipe up (Air, Earth) | Sandstorm |

A guard or a wall can come first, but the second has to be an attack.

## What moves do to each other

Every move is a thing in the world, whoever made it, and meets every other (`Clash.js`).

| This | meets | and |
|---|---|---|
| Any shot, wave, whip, breath or rush | another, coming the other way | the stronger goes on, weakened; equals stop each other. Water beats fire, fire beats ice, earth beats ice and water, air beats fire |
| Anything | a **stone** wall or raised column | is stopped. The wall cracks, and falls when it has taken enough |
| Fire · stone · water | a wall of **fire** | goes on stronger (your own) · comes out red hot · puts it out, in steam |
| Light things · heavy ones | a wall of **wind** | turned back · shoved aside. Your own wind speeds yours up |
| Water, wind, ice, fire | a ring of fire, a mist, a whirlpool, mud | puts it out, clears it, freezes it, bakes it dry |

**Your own wall, then another element,** within reach in front of you, is a move of its own:

| Wall | then | Makes |
|---|---|---|
| Stone (swipe up, moving back) | sideways: water | **Split Wall**: cut across, the top half flies at them with a wave behind it; the bottom half stands |
| | swipe up: earth | **Battering Wall**: all of it, along the ground |
| | circle: air | **Shard Storm**: blown to pieces |
| | tap: fire | **Molten Wall**: the top half, red hot |
| Fire (swipe up, moving back; needs a mix without Earth) | circle: air | **Walking Fire** |
| | sideways: water | **Scalding Cloud** |

**A shot nearly on you** (the last 0.8 s) is answered by the move you make: earth catches a stone and throws it back, water leads water round and returns it, fire takes a fire in and hits harder, air blows any of them back.

## From above

Eleven moves come down on somebody. They fall for 0.9 s, with a ring where they will land.

| Stopped by | |
|---|---|
| A **stone wall** | bends over whoever is behind it, a slab you could stand on. It takes any one of them. Somebody diving lands on it |
| A **crosswind** | slants over you: light things are thrown back, heavy ones and divers aside |
| A **wall of fire** | arches over: boils off water and ice. Stone and divers come through |
| **Any guard** | takes most of it, all round the body |
| **A shot, whip or breath** made while it falls | goes up to it instead: stopped or weakened |
| A hard blow, or any wind | knocks a diver out of the air |

Raising a wall plants your feet for half a second, and the roof reaches as far as you have backed away (5.4 m).

## What an element does to a body

The hero, the Wielders and, for ice, beasts: by one rule (`States.js`). What is on a body is fitted to its limbs and moves with them.

| | From | What it does | How it ends |
|---|---|---|---|
| **Frozen** | Freeze, Ice Ring, three Ice Spears | Ice climbs from the feet over every limb, about 2 s. No moving, no casting. The block slides if pushed and falls if dropped | It thaws · tap to crack it sooner · **your own Fire motion melts it, your own Water motion bends it off and throws it at them** (about half a second, bots too) · fire from anyone melts it · a hard blow shatters it, and hurts more |
| **Soaked** | any water, or standing in it | Drips; fire does less and won't catch; ice takes sooner and holds longer | dries in 5 s, sooner by fire |
| **Alight** | most fire | flames on the limbs, streaming as they run | burns out · water, a puddle or the pond |
| **Muddy** | Mud, Mud Pit | slow | washed off · fire bakes it to **clay**, held 1.5 s |
| **Knocked down** | Rolling Boulder, Stone Ram, Rock Fist, Earth Slam, Meteor, Axe Kick, Tidal Wave, Waterfall, Undertow, Downburst, Spike, Buried, Lava | on their back for about a second | up again |
| **Thrown up** | Geyser, Lift, Rising Gale, Updraft, Firestorm | turning over in the air, no control | they land |
| **Held by the feet** | Sinkhole, Swallowed | can cast, can't walk | 1.8 s, or a dash or leap |
| **Blind** | Steam, Sandstorm | a veil over the screen; aims wide | it clears |
| **On ice** | a frozen puddle | feet go on where they were going | off the ice |

Nobody can be taken hold of again for 2.6 s. A guard keeps all of it off but a fall.

## By hand (nobody locked on, or targeting off)

The game's own controls meet the same moves (`Hands.js`), so a fight can be had without a single motion:

- **Touch a thrown stone, fireball or ball of water** in the air: it is in your hand. Throw it back as you would any other.
- **Flick your stone wall**: the top half is cut off and goes that way.
- A **gust** turns light things back; wind, stream and jet push at, put out or light what they reach.
- What you throw meets their shots in the air, cracks their walls and puts out their fire.

## Where you see it from

The camera stands 6.6 m behind you. With the phone held **upright** it goes to 9.6 m, higher and with a wider view, or all you would see is your own back and a strip of the ring (`CAM.upright`; it begins where the picture is nearly square). A great move takes it a third further off again.

## Power

A round is meant to last 30 seconds to a minute, and all of it is measured against that (D-046, D-047).

**The bar.** A blow takes 0.52 of its harm off a full bar of 100, yours or theirs (`ROUND.toll`; a bot's bar is longer instead, which comes to the same). Healing and mending are cut the same. Everything else a blow does (what it breaks, how it throws, how it feels) goes by all of it, so hits are as hard as they were and there are more of them. **To make rounds longer or shorter, change that one number.**

**What a move is worth.** By how long it takes to make: a quick one does about 10 when it lands, a middling one about 15, a heavy one 20 to 24, fire that clings counted in. Less where it also holds, slows or lifts for long. What falls from the sky leads whoever walks. `qa/tricks.js worth` throws every move at somebody walking about and holds them to it.

**Growing.** Each fighter has one power. It grows with the harm they give, and by half of what they take, so whoever is behind isn't left behind: **II** at 50, **III** at 125, about 11 and 23 seconds into a round. ×1.18, then ×1.4. It shows as a ring and a chime, and as II or III by your elements and by their name. The next round starts everyone at I. Harm grows by the whole of it; size, reach and number by its root. A real source close by (a flame, water, loose stone, a height) adds 15%. A stronger move also wins more meetings. Setup → **Power** fixes it at I, II or III instead.

**Between two of them**, fairly matched, a round lasts about 40 seconds (`qa/tricks.js rounds`); against a hard one it is shorter. A great move takes most of a round to fill, and what you have is kept to the next.

## Each move is a story

Source, travel, impact, aftermath: fire is lit at the hand, drags smoke, clings, and leaves embers and scorch; stone is torn out of a hole it leaves, sheds grit, breaks, and lies there; water is drawn from the nearest of it, breaks, and lies in puddles that freeze, boil or carry a wave; air is seen by what it carries (dust, leaves, cloaks, grass, flames, loose stones). `qa/stories.js` holds all 80 to it: each beat came, in order; its matter was in the world; the same frozen frame differs with and without it; and the place is not as it was afterwards.

**What limits it, and the way round.** No claim that this is as good as it gets: twice a "can't" turned out wrong.

| Limit | Instead |
|---|---|
| Air has nothing to draw. Bending the light behind it, alone, could hardly be seen when filmed | Show what it moves, and let the bending be the last touch |
| Solving real fluid or flame in 3D every frame is judged too much for a phone beside a game (an estimate; not measured) | Shapes driven by the cause: where it came from, what it hit, which way the wind blows |
| Every pebble a physics body would break the debris budget (`PERFORMANCE.md`) | Stones with their own small arithmetic: fall, bounce, roll, get blown |
| A probe can prove a thing happened and was on screen, not that it looks real | Film every move, look, and play it |

| A wall can't stop what goes over it: it is a line on the ground | It bends over: the wall gets a second, flat piece when something is coming down, met by the same rules |
| Fire can't hold up a stone | It doesn't have to: a fire shot breaks it in the air, and Flame Cloak takes the rest |
| Holding the player can't be fair: their thumbs do nothing | Short, never twice running, and the thumbs do something: each tap cracks the ice |
| The hero's material is shared with half the world, so it can't turn to ice | It doesn't: ice is a second body, a piece fitted to each limb, that cracks, flies off and lies there |
| A player who pulls back to raise a wall runs out from under it (a probe found this) | The feet are planted, and the roof reaches after them |

**What a blow does (D-044).** By how strong it was (`data/training.js`, `BLOW`): from 12 up the world stops a moment, the camera comes in and goes back, whoever was hit is bent the way it came, and the lines in the floor light up outwards in the colour of what did it. Below that, only a spark: if every tap did it, it would say nothing.

**What it is made of (D-044).** Fire, dust and spray are solid billows, eaten away as they go (`Bursts.js`); a phone draws a pixel of one once, where a cloud of see-through sprites is drawn over itself twenty times. Never more than 90 of them, 56 ropes of water and 22 lines behind what is fast; the oldest go first. Nothing of it comes near the lens.

What would lift it next is the characters themselves: finer models, and a caster's whole body in each move.

## The screens (D-041)

Three buttons along the top, and one screen that matters.

- **You** (top left) and **Them** (top right) show who has which elements. Either opens **the match**: your four elements, their four, who they are, how good they are, and *Fight*. From the title it is the first thing you see.
  - A touch on an element is that one alone, whatever it was before. *All four* is one touch too. With *Mix* on, each touch adds one or takes it away.
  - *Same as you* keeps theirs with yours. Against something with no elements (birds, beasts, a golem, the Lessons), touching one for them makes it a duel with that Wielder.
  - Each choice counts at once and starts the round again, unless only your own changed and theirs is set apart.
- **The menu** (far right): resume, start again, every move, then one switch a line: the moves on screen, *Moving changes the move*, *How I swing changes the move*, warning rings, whether you can be hurt, locking on, and how strong moves get.

## What is on trial

**Moving changes the move.** Played on the phone 2026-12-22: **yes** (D-026). The switch stays, to compare.

- **Yes:** standing or strafing, toward them, back, and in the air each give a different move. Strafing never changes it, so a sideways dodge doesn't.
- **Falling** follows the element you used last: air floats, the others drop (D-037). It never hurts here. No fire carries you up in the arena, and nobody is off the ground for more than about 3 seconds before they are brought down, whatever holds them there (`ALOFT`); a ride and a great move have limits of their own.
- **No:** the left thumb only moves. The same motion again gives the next move of its string (three), and a swipe down guards. A rush goes the way you are already dodging.

Rounds won and attacks landed are kept, under *Every move*.

**All elements, one, or any few.** Each keeps its own motion, and the motions of those you leave out go to the ones you have: one element has twenty moves; with all four you have thirty-two. For training and duels, not for the story.

**Against:** practice partners who never hit back, a duel, three on one, last one standing, birds, beasts, a golem, or a friend online. Three levels of skill, and whether you can be hurt. **Their moves** are the same as yours unless you choose otherwise.

## Your own fighter (D-049)

The match → *My look*. Skin, hair (eight kinds) and its colour, face, what is on your head, clothes, tunic, cloak and metal. Turn them with a finger. *Surprise me* deals all nine; *Undo all* is the usual hero. It is who you are in the arena, and who the other phone sees in a duel; the story keeps the one you made at its beginning. Looks only: everybody is the same size, speed and strength.

To add a choice: put it at the **end** of its list in `src/data/looks.js` (what is kept and sent is its place in the list), and model it in `HeroModel.js` (`_hair`) or `Npc.js` (`addExtras`).

## The tournament (D-056)

Title → *Tournament*, or the arena's match screen → *Tournament*. Eight enter: you, and seven of the computer's fourteen.

| | Who meets | Win | Lose |
|---|---|---|---|
| Duel 1 | everybody, drawn | one win | one loss |
| Duel 2 | winners with winners, losers with losers | two wins: in the final | two losses: out, seventh |
| Last chance | the four with one of each | in the final | out, fifth |
| Final | the four who are left, all at once | champion | second to fourth |

- **A fight is one round.** Everything you can do in the arena you can do here, with your own moves and look; both can be changed between fights.
- **The final:** each for themselves. Tap somebody to turn on them; an arrow at the edge shows who is attacking you from where you can't see. Bring one down and you take back a quarter of your health.
- **The ring** closes after 55 s in a duel and 45 s in the final. Outside it you burn.
- **Beaten twice** you can watch the rest, or enter again. How many you have played and won is kept on the phone.
- **The Climb** (D-058): one life, floor after floor. How hard a floor is runs from Easy's numbers on the first, through Normal's on the ninth, to Hard's on the twenty-first, and on from there without an end. The third floor of every five has a cup's rule, the fifth is four in the ring or two against you. Your health goes with you: a win gives 30 back, a fifth floor all of it. Leave whenever you like: it goes on from the floor you were on. `data/climb.js` has every number, `training/Climb.js` is the referee, and a floor is one more fight of `training/Tourney.js`.
- **Your record** (D-059): tournaments won, highest floor, wins over rivals, fights won in a row, online duels, the best medal in each cup, the last eight you finished, and how you stand with each friend. In a line on the title and on the first screen; touch it for the page. `training/Record.js`, on this device only.
- **What it is worth** (D-057): coins for what you did, six cups with a medal each, your record against each of the fourteen. Coins buy looks, in *My look*, tried on first; the crown is won in the Masters' Cup. `data/purse.js` has every number, `training/Purse.js` keeps it, on this phone only.
- **Boosts** (D-062): one of three before every fight after the first, kept to the end of that tournament or climb; ten of the nineteen are opened with coins. `data/boosts.js` has every number, `training/Boosts.js` what they do.
- **The end** (D-063): what happened → what it was worth, and what it opened → one next match by name. `training/Next.js` picks it; `training/Board.js` draws it.
- **Code:** `net/Cup.js` the referee (no pictures, no clock of its own) · `training/Tourney.js` one fight of it, and the ring · `training/Board.js` the screens · `training/Faces.js` the portraits · `data/cup.js` who the computer sends, and every number.
- **With friends:** *With friends* → make a room, send the link. Up to eight; the computer fills the rest, stands in for anyone who goes away, and gives the place back when they return. Whoever made the room picks the cup and begins. Friends are kept apart until the final where the draw allows it. What phones say to each other in a fight is `Wire.js`, for a duel and a tournament alike: each phone decides what hits its own player, and one phone, the bout's owner, speaks for the computer's fighters.

## Battle (D-068)

Title → Arena → *Battle*. Up to eight, everybody for themselves, three minutes, and nobody is ever out: down is back in three seconds, safe for two, or until you strike.

- **The number over somebody's head** is what you score for bringing them down (`worth` in `src/net/Fray.js`). Gold, with a star: they got you last, and are worth one more to you.
- **Twists:** *Glass* (every blow twice), *Great moves* (everybody has one ready), *One element*, *Close quarters* (half the ring), *The hunt* (three more on last round's winner). Whoever came last picks one of three.
- **With friends:** a room and a link, like a tournament's. Anybody can come in while there is a place or one of the computer's to take it from. After a round the next can begin once all are ready, or after 25 s.
- **Where:** `src/training/Battle.js` (a round), `BattleBoard.js` (its screens), `Score.js` (what it says while it is on), `src/data/battle.js` (every number), `src/net/Fray.js` (the referee), `scenes/battle.json`. Checked by `qa/fray.js`.

## Two players on one screen (D-064, D-065)

Title → *Two Players*. Each half takes whoever turns up first: a button on a controller, Enter on the keyboard, or a phone pointed at the square.

| | Controller | Keyboard | Phone |
|---|---|---|---|
| Move | left stick | W A S D | left thumb |
| Fire's stroke, a tap | B | L | tap |
| Earth's, up | Y | I | swipe up |
| Water's, sideways | X | J | swipe across |
| Air's, a circle | A | K | circle |
| The strike down | RB | O | swipe down |
| Keep it up · earth's is the ride | hold the button | hold the key | draw, then rest |
| The special one | LT with it | Shift with it | hold still first, then draw |
| Lead what you sent | right stick | arrows | keep the thumb down |
| Take what comes at you, lead it, send it back | hold LT | hold Shift | hold still, drag, let go (it says when; D-067) |
| Great move | RT, let go to loose it | U | Great |
| Jump | LB | Space | Jump |
| Split the screen the other way | View | V | Split |
| Pause | Menu | Esc | the three lines |

- **A match** is first to three rounds. The loser of a round takes one boost of three and begins a little ahead with the great move. The loser of the match may turn the next one into one of the cups' rules.
- **One player:** RT puts the computer in the other half.
- **A controller that goes** (batteries, sleep) stops the fight for both; the same one, or another, goes on with it.
- **A phone** needs the internet for its first second, to find the screen. Then the two talk straight to each other where the network lets them.
- **Code:** `training/Couch.js` the match · `training/Hand.js` what a player's buttons do · `training/Halves.js` two cameras and what is written in each half · `input/Pads.js` controllers and the keyboard · `training/Phones.js` the screen's end of a phone · `net/Peer.js` the line · `pad.html`, `src/pad/` the phone's page · `ui/Qr.js` the square · `data/couch.js` every number and every button.

## Online duel

Title → Arena → **Online Duel**, or the match → *A friend*. One makes a room and sends the link; the other opens it. Each picks a set and its elements, hidden until both are ready, then best of three. You can change all of it between rounds. A round is 150 seconds; after that, more health left wins.

- **Your sets, moves and look are there too** (D-049): Set 1 to 3, *My moves* and *My look* in the lobby, while you wait and between rounds. They are the arena's own: what you change there is changed. Changing something takes back Ready.
- You have 60 seconds from your last change and four minutes in all, counted only while the other waits for you; the last 20 seconds are shown.
- Always locked on, and it can't be paused: the other one is still there.
- Each phone decides what hits its own player (`Versus.js`), so what stops a move on your screen has stopped it.
- A dropped line has 20 seconds to come back, and a reloaded page gets its seat back.
- The server, putting it online, the daily cap and moving to another host: [`server/README.md`](../server/README.md). Until its address is in `src/data/net.js`, the menu says online isn't set up.

## What to decide by playing

1. Do the Lessons teach it? Could someone who has never seen the game fight after them?
2. Is the motion → element pairing remembered without looking at the list?
3. Does the lock's camera help, or fight you?
4. Is one element rich enough for a whole fight?
5. Which moves never get used?
6. Do you see a shot in time to answer it? Can you tell why a move was stopped?
7. Does growing within a round make it better, or only run away with whoever is ahead?
8. Is the pace right: do you ever look at the breath ring, and is two seconds of ice too long?

What is agreed goes into the game through a new entry in `DESIGN_DECISIONS.md` (D-025 is this trial).

## Where things are

| File | What |
|---|---|
| `src/data/training.js` | every number: 80 moves and 47 to choose from, holds, combinations, opponents, skill, camera |
| `src/data/subtypes.js` | lightning, ice, lava, crystal: the twenty moves, what two of them make, what they cost |
| `src/training/Subtypes.js` | what is their own: striking at once and jumping on, lava that lies there, crystals that stick, the mirror and the cage |
| `src/training/Arcs.js` | lightning, as seen |
| `src/training/Motions.js` | reads the thumb and the stick (pure, unit-tested) |
| `src/training/Moves.js` | does a move, for any fighter against any other |
| `src/training/Swing.js` | how a stroke was made, and what that does to a move (pure, unit-tested) |
| `src/training/Steer.js` | how what you sent follows the thumb |
| `src/training/Chains.js` | moves that go on from one another |
| `src/training/Stories.js` | what each element does from source to aftermath, as seen |
| `src/training/Matter.js` | what they are made of: flames, loose stone, water, puddles, dust, leaves, gusts |
| `src/training/Bursts.js` | what has volume (fire, dust, spray, steam), the lines behind what is fast, and the shape of a wave that breaks |
| `src/training/Stage.js` | the ring of standing stones, its light, its bowls of fire, and the runes in the floor (`Kit.js`, `inlay`) |
| `src/training/Spectacle.js` | spikes of stone and ice, the sheet of a wind wall |
| `src/training/Clash.js` | one move meeting another; `meet()` is the arithmetic (pure, unit-tested) |
| `src/training/Hands.js` | the game's own controls against the same moves |
| `src/training/Power.js` | how a move grows (pure, unit-tested) |
| `src/training/Tempo.js` | what a move takes: wind-up, rest, breath (pure, unit-tested) |
| `src/training/Above.js` | what falls, the roofs that stop it, and meeting it on the way |
| `src/training/States.js` | what an element does to a body, and what is seen on it |
| `src/training/Tricks.js` | the fuse, the double, the called stone, the burrow, the cloud, the tether, the echo |
| `src/training/Sets.js` | which move is on which stroke; what a move is for (pure, unit-tested) |
| `src/training/MySet.js` | the screen where you choose them |
| `src/training/MyLook.js` | the screen where you make your fighter; the choices are in `src/data/looks.js` |
| `src/training/Setup.js` | the match and the options (`Panel.js` is what shows during a fight) |
| `src/training/Coach.js` | the Lessons, built from the move lists |
| `src/training/Fighters.js` | the hero, creatures and computer Wielders behind one interface; how a bot thinks |
| `src/training/Training.js` | the lock, the input, rounds, results |
| `src/training/Field.js` | all of this in the story's own fights (D-052): what is yours by now, who can be locked on to, no arena round it |
| `src/training/Panel.js` | the setup, health over heads, the list, the trail |
| `scripts/scenes/training.mjs` | the place: a 48 m ring, a pond, a stone yard, things to break, ruins to climb |
| `qa/couch.js`, `qa/pad.js` | proof of two players: with made-up controllers; with two phones and a real server |
| `qa/training.js` | the probe (`node qa/training.js 5 9` runs only those checks; 12 to 17 are the Lessons) |
| `qa/steer.js` | proof of steering, of the nine combinations, of the bots at both, of thirty body shapes |
| `qa/arena.js` | proof of the place, of what a blow does, that every element's matter comes and goes, of the charge, and what a frame costs |
| `qa/sets.js` | proof of the forty-seven new moves, of choosing them by touch, and of who else uses them |
| `qa/subtypes.js` | proof of the twenty special moves, of holding till it sparks, by touch, of every pair of the eight |
| `qa/tricks.js` | proof of the seven tricks, of how you grow, of what every move is worth and how long a round lasts, on a clock of its own |
| `qa/stories.js` | proof of the stories, the meetings, the wall moves, the hands, power, time, what falls and what holds (`node qa/stories.js fire above`) |

The game's side is four small hooks: `lab` in `Game.js`, `Creatures.spawn`, `Vitals.soften`, and the scene's name in `main.js`.

## Not in it yet

- **Water runs out nowhere.** D-023's drawn-and-carried water isn't in this trial: all four elements come from your hands.
- **Battle royale.** Last one standing plays the format against bots; online is two players (below).
- **Quick match with strangers.** It needs a server that checks what phones report (D-031).
- These moves for a creature: beasts and birds keep their own attacks.

## Carried by your element (D-034)

Swipe up and **keep the thumb down**. The left thumb steers. The right one, from where it rested: up, down, and a flick aside for a burst of speed. Let go to drop off (nobody is hurt landing). It carries you on whatever is in your hands: the element you used last, or the one a swipe up is.

| | How it goes | Who it hurts | Letting go, once it is open |
|---|---|---|---|
| Riding Slab (earth) | heavy, runs on, holds its height; going down it lays a ramp and picks up speed | whoever it runs into | Slab Throw |
| Water Jet | stops and turns at once, up to 6.5 m | whoever is under it, soaked | Falling Tide |
| Jet Flight (fire) | fastest, sinks unless you push up, takes the most breath | whoever is under it, burned | Comet |
| Wind Ball (air) | rolls, and bounces as high as you push | whoever it runs into, thrown | Loosed Ball |

It uses breath all the while, more for a burst. A hard blow knocks you off; so does running out of breath. Code: `src/training/Ride.js`; numbers: `RIDES`, `RIDE`.

## What you learn by doing (D-034)

Nothing is locked that you had before. Doing a thing well adds to it, and the menu → *Every move* → "What you have learned" shows how far along you are: riding opens each ride's ending, five blocks open **Counter** (a move right after a block hits 1.35 times as hard), five answers open **Quick Hands** (no wind-up right after one). Kept on the phone (`src/training/Mastery.js`, numbers `MASTERY`). In a duel online everything is open to both. Bots have them by skill (`SKILL.opens`).
