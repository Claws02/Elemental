# ELEMENTAL: the story

The story outline: who the people are, what happens in each act and each kingdom, and how the world answers the player. It follows `DESIGN_BRIEF.md` (§17–32) and what is already built; where the build changed the brief, the build wins and it says so here. **Open decisions** are marked ❓.

## The spine in one paragraph

A festival-night accident wakes a Conduit, the first person in living memory who can hold all four elements. Cael, a stone-reader who has followed the old Oruun stones across the Empire, takes them on the road and teaches them restraint while they travel the six kingdoms. The player helps everywhere they go, and every kingdom keeps its own account of what that help cost. Someone is feeding those accounts: the Architect wants the elements under one hand, and a Conduit everyone fears is the perfect reason to build that hand. Cael finds the thread first. By the time the player believes him, they have already done the one thing they can't take back.

## What the world remembers (built)

| What | Where | Who reads it |
|---|---|---|
| Five tallies per kingdom: harm, care, excess, spared, killed | `core/Ledger.js` | Standing (*the cause of all this* … *saviour*), rulers, folk, endings |
| Story flags: choices, outcomes, who saw what | `prog.flags` | Later scenes, Cael, named characters |
| Each building's state, and who burned it or saved it | session state `<id>`, `<id>@by`, `<id>@saved` | The people who live there (`story/Talk.js`) |
| Every burned house and broken bridge, kept | `scene/Loader.js` persistence | The return visit |

People answer from this when the player taps them: first the scene's own lines, then their house, then their own lines, then their kingdom's folk by standing (`data/talk.js`).

## Roads the story hasn't reached (built)

Every road out of a kingdom is closed until the story gets there, by someone you can see: a Lantern warden on every road to Halcyra (registry papers, until Act III), the Lord-Warden's man on the roads south (until the Watchstone) and north (until Saltmere), the Oruun door at the Cold Forge (until Lesson III), the Ember Guard at the Skyreach switchback (until Cindrel), and a caravan master on the desert roads (until Act III). Walk into a closed road and the keeper says why and you're turned back; the compass only routes along open roads. The way back is always open. `ROADS` in `src/data/world.js`; *test: `qa/world.js`.*

## The people

**The player.** A young smith's apprentice in Veyra (name and look from the creator). Not chosen, not trained, not cruel. Wants to help. The game never says they're wrong to; it shows what helping cost.

**Cael.** Stone-reader, Wielder of Earth (and quietly more), the emotional centre. Dry, observant, kind in ways he won't admit. *Built:* he arrives after the fire to put it out and offers the charm; he is not the brief's first-act antagonist. His arc: teacher → friend → the man everyone cheers while the player is blamed → dead by the player's hand. He believes the Oruun verse names two people, *one who saves the world and one who changes it*, and that he is the first.

**Bram Holloway.** Best friend, the smith's son. Stays in Veyra in the prologue; joins later (Act II) when Veyra sends him after you, or when you send for him. He remembers what you did to his barn.

**Wynn.** Veyra's elder and keeper of the stone. Half-remembers the verse. The first to see the stone answer you.

**Isolde Marr.** A Lantern Office officer (badge, braid). Assigned to watch you in Act V; becomes the only person in Halcyra who listens. **Decided: a true friend.** Recruited to watch you, she chooses you; the betrayal is elsewhere.

**Kestrel.** A Skyreach glider-girl who wants to fly more than anything. Teaches Air by example (Act IV). Comic heart, high stakes: she is the person your Firestorm can hurt.

**The rulers** (one per kingdom, each with a hall: a landmark that can be destroyed, at heavy cost):

| Kingdom | Ruler | Town | What they care about | Faction |
|---|---|---|---|---|
| Verdant Reach | Lord-Warden Aldric Maren | Thornwick | Roads, bridges, harvest. Keeps accounts | Stonebound (ruins) |
| Emberwall Marches | Forge-Queen Talia Vorn | Cindrel | Furnaces; fire as a craft | Ember Guard |
| Saltmere Coast | Tide-Regent Oriel Sand | Lanthe | The sea wall; the tide's mood | Tidekeepers |
| Skyreach Heights | Abbess-Prince Senn | Vaelmont | The bells, the winds, the climb | Skyborne |
| The Glass Expanse | Matriarch Yessa Keth | Sarn | Water, wells, the shrinking oasis | (riders; no Wielder order) |
| Halcyra (capital) | Empress Ilvane IV | Halcyra | The Empire's shape | Lantern Office (High Lantern Corvane) |

**High Lantern Corvane.** Runs the Lantern Office, which registers and polices Wielders. Hard, honest by his own lights, the obvious suspect. **Decided: a red herring.** Not the Architect: he is what the Architect hides behind, and may stand with you at the end.

**The Architect.** Wants the elements under one hand: a world where no Wielder acts unregistered and no Conduit acts at all. Has been nudging monsters, provoking Wielder orders, and spreading the story of the player's destruction (some of it true). **Decided: Master Thessaly**, the Oruun scholar Cael studied under, who taught him to read the stones and taught him the verse. Thessaly wants the Conduit as a lever. Grey-cloaked, grey-eyed, paying in silver with no face on it (Doran's "man in grey" in Thornwick, Act I). Cael's death and the Architect are personally tied; the Empire's institutions stay morally grey rather than evil.

**The Oruun.** The vanished civilisation that learned to hold the elements in balance. Their stones stand all over Aerath; their ruins can't be destroyed. The standing stones are the balance's nails; one cracked in Veyra the night you woke.

## Prologue: The Night the Lanterns Lit (Veyra) — built

Four beats, one night (`scripts/scenes/veyra.mjs`, `qa/prologue.js`); each has its own light.

1. **Lantern Night** (golden hour, into twilight). Bram at the forge (earnest or teasing); you carry his lantern hoop across the square to Mira's table; the festoons light as you set it down. Tam points at a red line on the ridge.
2. **The stone.** Wynn sends you to put a hand on it for luck. It answers, for you alone. You answer her (*what does it mean* / *it was nothing* / *can I touch it again*). Then it cracks, all four elements go through you, and the flock comes out of the dark.
3. **The fire** (ember night). For a moment nothing answers and you can only run; then Fire wakes in your hands and spills onto your own roof. The village runs a bucket line; the barn is burning. Cael arrives mid-fight and raises a rampart across the square against the last dive.
4. **Dawn.** The night is counted: what burned, Bram's barn, who Veyra blames. Wynn asks Cael who he is: he walks the old stones and writes down how they are, and Veyra's was next. You can't stay; help, hunt, or say nothing. Earth first, then the charm (wear it, or carry it). Last, a wedge cut out of the stone's foot, with moss in the cut: since spring. The road east, behind Cael, on foot.

## Act I: The Road and the Reach

**The Oruun Gate** (the pass between Veyra and the Verdant Reach; Lesson I, *The Quiet Element*). An Oruun ruin across the road with a sealed passage. Cael teaches Earth: lift, hold still, set down on the plate. Then the trial: the passage is the way through. Break it (loud), burn it (if you didn't wear the charm), or find the counterweight and open it standing (quiet). Cael remembers how you did it. Then through the gorge: the slope above the road lets go, with a carter called Hob under it. Cael lends you his steadiness to raise the ground (you learn it properly in the yard); hold it between Hob and the slide (*held*: care) or don't (*lost*: he limps). The seal stone that kept the slope up has had a square cut out of its foot, and Cael says the rule the story runs on: the old stones lean on each other; cut one, and it stands until the weight finds it. *(Built: `scenes/gate.json`, `qa/gate.js`.)*

**Thornwick: The Dry Mill** *(built: `scripts/scenes/verdant.mjs`, `qa/thornwick.js`)*. Cael leads you over the bridge into town.
- *Before you arrive:* since the night the stone cracked, a rockslide has dammed the river in the hills above town. The river is low enough to ford; the mill has stopped; the lower fields are drying. Maren's men can't move the stones. Folk mention it when you talk to them.
- *The problem:* reach the slide and open the river.
- *Approaches:*
  - Lift the six rocks off the timber jam with Earth: the river carries the jam away (quiet; care; Cael approves; Earth control grows).
  - Break the jam: the river comes all at once; the dock and the mill's wheel go with it (loud; harm and excess, on your account).
  - Burn the jam (if fire is free): it opens, and the hillside smokes (burned; excess).
  - Leave it: the river stays low, the mill still; Thornwick talks about it.
- *At the slide:* the first Wielder you meet, Doran of the Stonebound, who says the stones *moved on their own* the night of the crack and that a stranger in grey paid him to keep people away. Under the slide stands another old stone, already cut: that's what he was paid to keep people from seeing. First hint of the Architect.
- *Consequences:* the river and mill state persist, and so do the dock and the field. Maren's standing moves. Folk lines change.
- *Return visit:* the mill turning (or wrecked), Pell the dockhand who lost the dock, Hobb the miller, Maren's accounts. Cael has gone on north to the ruin; the next build is there.

**The training yard** *(built: `qa/yard.js`)*. Before the ruin, Cael takes you to the Lord-Warden's yard east of the hall: Sergeant Brask, four straw men that stand back up, and a pile of stones that never runs out (a thrown stone crumbles and a fresh one rises). Knock three down; Cael counts with you. Then Brask brings out two that slide up and down the yard on runners: throw where they'll be. Then the drill: set two stones down softly on the plates, however sure your hold already is, and more until it's sure (Earth Control 3), and Brask mentions the boar in the north fields (an optional hunt). Then the ground: hold your hand on bare earth and a stone tears up into it (throw it), and hold on and the earth rises as cover (Control 4). Practise to Control 5 and Cael calls you ready; walk out before then and you go anyway, and he tells you to stay behind him at the ruin. Cael goes ahead north. On the road north, alone, Thornhounds come out of the long grass: the first fight on a road, after the yard has taught throwing. The yard stays for practice. (At the ruin you can also catch a Stonebound's stone in the air and send it back.)

**The Watchstone** (end of Act I) *(built: `qa/ruin.js`)*. An Oruun ruin north of Thornwick's fields. Cael has gone ahead; he asks you to put your hand on its stone, cracked like Veyra's. Inside the crack: chisel marks, square and patient, and a shred of grey cloth with a silver thread at its foot (clue 2). Cael goes quiet: *"I know this hand."* (He won't say whose yet.) Then the Stonebound come, led by Varn, thinking you're the ones cracking their stones. The first Wielder fight: Cael holds one off; you make the other two yield. They keep their distance, lift a stone where you can see it and throw it; lift one yourself and they raise a slab. Wielders never die: beaten, they kneel and yield (spared). Cael ends it without breaking a stone. Let them go, send them to Maren, or ask what else the grey man said (*that he was tired of burying towns*). He'd warned them of a Conduit ten days before there was one, and Cael notices. Here he took the wedge away with him.

> **PLAYER:** "Why are these people attacking us?" **CAEL:** "Because they think we're the problem." **PLAYER:** "Are we?" **CAEL:** "Not yet."

## Act II: The Apprentice

**The Sunken Cistern** *(built: `scenes/cistern.json`, `qa/cistern.js`)*. The road south from the Reach. Bram has caught up at the border (Hollis said don't, so he came, with Mira's bread); he brings Veyra's news, and travels with you from here. Cael leads to an Oruun cistern, a sunken pool by the road, where somebody's camp is burning. Lesson II: Water answers now (trained, charm or no); draw a stream from the pool and put the fire out before it reaches the tents (care). The smoke draws Emberwings, the kind that came for you in Veyra: wet wings don't fly. Then the drill: Cael lights hay bundles one at a time and you put them out, until the water goes where you mean it (Water Control 3), and he teaches you to tear it free into an orb and throw it. Then the sluice: the Oruun opened it with water, not hands; hold a stream on its wheel and the gate rises. *"Water doesn't push. It persuades."* Practise to Water Control 4 and Cael calls you ready; go on before then and he tells you to stay close at the sea wall. On south to Saltmere.

*Whose camp it was:* Thessaly's, on his way north from Saltmere, and his own small fire got away from him. He comes out in Bram's blanket while Cael is up on the rim, thanks you, asks *"does it ever get away from you?"* (`camp.answer`: honest, learning, back), and leaves a silver coin with no face. **Nobody names him, and nothing on screen may before the Rotunda.** Cael misses him by a minute, was asked the same thing once, and doesn't say by whom.

**Saltmere: The Sea Wall** *(built: `scenes/saltmere.json`, `qa/saltmere.js`)*. Cael leads you down to Lowtown, a quarter that has lived below the sea for eight hundred years behind an Oruun wall. Three nights ago the stone in the wall split and the wall opened; the Tidekeepers (Saltmere's water Wielders, captain Nerys) have held the water since, and the spring tide comes tonight. Tide-Regent Oriel Sand meets you at the wall (the Stonebound's letter about you came the day before Cael's). Answer her (*I'll close it* / *they think I did this* / let Bram answer).
- *The tide:* the sea rises on the whole coast; Lowtown fills through the gap. The Oruun built the wall to close itself: lift the fallen wall stones (Earth) and set one on each of the three sockets in the gap, and the wall rises, short of the tide. The rest is Water: hold a stream on the wall's wheel, as at the Cistern's sluice, and the sill comes up. A Tidal Wave throws the flood back while you work.
- *Outcomes:* closed before the water tops the sill, Lowtown stays dry (*held*: care); late, it's wet to the knee (*wet*: less care). Folk and Oriel remember which.
- *The Tidestone:* Cael asks you to touch the stone that split. Chisel marks again, the same hand as the Watchstone, a wedge gone from the base. The new thing: a grey man had warned Lowtown to sleep uphill tonight. He knew the night, and he minded: *"Once is a grudge. This is a pattern."* Nerys: every stone that breaks, the Conduit's just been. Show her the marks, tell her it bothers you, or ask who told her (a grey coat at the fish market, silver with no face on it).
- *Why north:* earth, then water. Fire's next, and the Marches are where fire is.
- *After:* the tide turns; the Regent goes home to the council house; the wall stays closed on every later visit.

**The Cold Forge** *(built: `scenes/forge.json`, `qa/forge.js`)*. After Saltmere the compass shows the way north (the journey marker: back through the cistern and the Reach, then up a pass toward the Marches). Halfway up, in a ruined court, stands an Oruun forge, cold a thousand years, and beyond it a door the Oruun closed across the pass. Lesson III, *Fire, held*: Fire answers now, trained; hold it on the forge's heart and its heat climbs, let go and it cools. Keep it in the gold band for six seconds and the forge is lit for good, and the door opens. Feed it more than it needs and its heart-stone cracks (the crack stays, and Cael says so: *"That's what fire does when you want too much from it."*). That night, a camp at the forge: *"You could become something incredible." "A hero?" "Something more important than that." "What's more important than being a hero?" "Knowing when not to be one."* (or say you just want to help, or say nothing; remembered). Cael on why anyone would cut a stone: every seal has a wedge at its foot that the Oruun turned to close it; take it and the seal cracks, keep it and you have a quarter of a key. His teacher called them locks; he always thought they looked more like lids. And, before you choose your answer: one day all of it will come at once; put it down where it hurts nobody else, and there's no lesson after that one. (Both are what the ending pays off.) In the morning, through the door to the Marches.

## Act III: The Marches (Cindrel) — built

`scripts/scenes/emberwall.mjs`, `qa/emberwall.js`. Forge-Queen Talia Vorn's great forge was built round a stone nobody could move; the stone split, and the forge has climbed ever since. While you talk, magma breaks out under the timber houses of the lower quarter.

- *The crisis:* three vents. Water crusts one over for a while; stone on the crust, dropped or raised, seals it for good. A stone on a live vent is thrown off. Left alone the pressure climbs and it spits fire on the houses. Steam Veil is taught here.
- *The Slagheart:* the heat goes up through the forge instead and stands up in Oruun plate. Its slam shows its ring first (get out, or get off the ground). Water sets its joints; then stone breaks them.
- *The great forge:* it made the Slagheart and would make another. Lesson III turned round: a fire that wants to run. Hold Fire on its heart to draw the heat off, and keep it in the band. Unmarked, cracked or smothered, she remembers. She teaches lava here, as a warning.
- *The birds:* the emberwings left these vents on Lantern Night, when the stone split, and flew west: Veyra's flock.
- *The Kilnstone:* the same cut. Earth, water, fire: one of each. A scholar in a grey coat asked to study it in spring; she gave him lunch. Cael goes quiet about a teacher who cut his own chisels.
- *The verdict:* the lower quarter standing and Emberwall not against you: the Ember Guard is **pledged**. Otherwise the pass is **sealed** behind you.

## Act IV: Skyreach (Vaelmont) — built

`scripts/scenes/skyreach.mjs`, `qa/skyreach.js`. Nine days without wind. Abbess-Prince Senn; then Kestrel on the glider dock, who is less reverent. The Windstone, touched, wakes Air. **Lesson IV:** glide off the dock through three rings, over the braziers' heat; then a cyclone; then ice, from the basin by the dock. Senn's scholar came in spring to hear the bells, and wept.

- *The choice:* the bell rings; Lantern Sentinels and galekites are in the plaza, and a grey cloak is going for the old stair. **Protect** the monks, or **chase**.
- *The first separation*, either way: *"You want to save everyone." "What's wrong with that?" "Nothing. That's what makes you dangerous."* Cael goes after him alone. Chase, and three monks die and the cloak is gone anyway (a silver coin with no face on the step). The kites ride the wind you woke: the cyclone takes it from them. Cael's note answers whether you ever asked him whose hand it was.
- Bram stays: because they need hands, or because there are three to bury and you didn't look back. The capital road opens.

## Act V: Halcyra, the Heart, the Rotunda — built

**Halcyra** (`scripts/scenes/halcyra.mjs`, `qa/halcyra.js`). Your likeness is on every corner. Isolde Marr, third desk, was meant to have you arrested and reads things before she files them. High Lantern Corvane: two chests of blank silver gone from his mint, under his own signature; it isn't him. The East District is burned to hang it on you: put it out. The broadsheet blaming you was printed the day before. Cael had asked for the tutors' rolls: one name is cut out of every page, and Corvane only ever called him Master. Cael has gone to the Heart, alone.

**The Glass Expanse** (`scripts/scenes/glass.mjs`, `qa/glass.js`). The four Orders are waiting at the first stone, and Cael is between them and you. Each captain answers for what you did in their country. Show them the cut, or dare them; three fight, and yield (shown the cut, the captains call it off). All that power over an open seal calls up a Wellspawn; you beat it with Cael. It goes on coming, through you. **The accident:** *hold it* (Control) or *let it go* (Power). Cael steps into it either way. *"You didn't hurt anyone." "I hurt YOU." "…You didn't hurt anyone else."* *"You finally did it."* His satchel: every stone, every road, a page about your answer at the Cold Forge, and a letter signed Thessaly. The Orders come with you, whatever you vow.

**The Great Rotunda** (`scripts/scenes/rotunda.mjs`, `src/creatures/Architect.js`, `qa/ending.js`). Back in Halcyra Isolde is at the gate; Empress Ilvane was taught to read by him. Whoever you won over comes down the stair. **Master Thessaly** was nine when a kind Conduit sneezed and he had no town; four wedges (earth, water, fire, air: the Watchstone's, the Tidestone's, the Kilnstone's, the Windstone's) and one Conduit turn the key, and nobody ever carries anything again. Veyra's he only loosened: a stone about to go rings, and only a Conduit hears it. He needed to find you. Three phases behind a seal of runes that only combinations and full-strength moves break (steam, ice, a wave, a cyclone, a slam, his own stone thrown back; never the same one twice for full effect): Earth pillars and stones; Water sweeps and Fire jets; all four and a cyclone that follows you. He kneels. **Spare** him to answer for it, or walk past. Then the seal: **mend** it and give the wedges back, or **break** it and teach everyone. He tells you that you've met, and quotes what you said at the Cistern.

**The epilogue and credits** (`src/ui/Ending.js`): a page for each kingdom, from the ledger and the flags (Bram's barn, the charm, the Guard, the monks, Cael's stone, Thessaly, the seal). Then the title, **New Game+** (what you learned stays; the world forgets) or **Free Roam** (every road open, everyone remembers).

*Changed from the first outline:* the brief's "second Cael encounter", where you fight him, became the two of you fighting side by side before the accident; and the Architect's fortress of moral puzzles became one room.

## How people answer you (the rules)

- **Never a meter.** The world speaks in people: folk lines by standing, rulers by standing, named characters by flags and by what you did to them.
- **Both can be true.** *"You put out the fire on my house once. Then you burned it. I don't know what you're supposed to be."*
- **Return visits matter.** Every town gets one; what's broken stays broken unless someone rebuilds it.
- **Cael notices.** Fire reached for, walls broken, people spared; he says so rarely, and it lands.

## Building it: what's next

1. ✅ The stone, and talk-to-anyone.
2. ✅ **The road out:** the Oruun Gate between Veyra and the Reach (`scenes/gate.json`); Lesson I in it; Cael walks with you; no teleport, no card.
3. ✅ **Thornwick: The Dry Mill**, with the river and mill states, Doran of the Stonebound, the return visit. Cael leads the way throughout (character role `lead`).
4. ✅ **The Watchstone:** the stone cracked on purpose (Thessaly's hand, which Cael knows), the first Wielder fight (the Stonebound: a new enemy that yields, never dies), Act I told.
5. ✅ **The road south:** the Sunken Cistern, Bram joins, Lesson II (Water: draw, aim, douse; drive a wheel).
6. ✅ **Saltmere: the sea wall** at spring tide: Oriel, Nerys and the Tidekeepers; the wall's sockets; the second stone cut on purpose.
7. ✅ **The Cold Forge:** the journey marker north; Lesson III (hold the forge's heat in its band; overfeed and it cracks); the camp at the forge.
8. ✅ **Cindrel, Skyreach, Halcyra, the Heart, the Rotunda**, the epilogue and the credits. `qa/playthrough.js` plays the whole story on one save, by the real roads.
9. **Next:** play it on a phone, and tune the last four chapters by feel: they've been played by probes, not by people.
