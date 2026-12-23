# FEEL — a card for every verb

What each thing the player does should feel like, what the build does today, and the numbers that tune it. Written 2026-12-13 (director pass, phase `feel`) from reading the code, not from playing it.

**How to read a card.**
- **Intent:** what the player means.
- **First response:** what answers the finger, and how fast. The rule is 2 frames or less, else a wind-up the player can see.
- **A / Ac / I / F:** anticipation, action, impact, follow-through.
- **Weight**, **Failure** (what a miss looks and feels like) and **Cancel** (how to back out).
- **Tuning:** keys in `src/data/`.
- **Status:**
  - **[verified]** means a probe measures it (named).
  - **[unverified until played]** is the default for anything about feel: only Caleb's thumbs can verify it.

**Sound and haptics** (D-018, D-019) answer events, so every verb that fires an event below now has both. The cards name the event, and `src/data/sound.js` holds the voice.

**Shape cue** (D-020): every hold ring is cut in its element's pattern and carries its glyph.

**Found while writing these:**
- Movement, camera, touch and aim-assist numbers lived in the modules, against the rule that tuning lives only in `src/data`. They are now in `src/data/feel.js`, with values unchanged by the move [verified, `qa/unit.mjs`].
- The throw's wind-up plays on the frame the stone leaves. A flick can't be predicted, so the arm is follow-through, not anticipation [rec: keep it; read it on the phone].

---

## Movement

### Walk / run
- **Intent:** go there.
- **First response:** the body accelerates on the next physics step, and the stick knob moves the same frame [verified that the stick moves the hero: `qa/movement.js`; frame count unmeasured].
- **A / Ac / I / F:** — / lean into travel / — / slows at 36 m/s², a touch sharper than starting.
- **Weight:** 70 kg sphere, 28 m/s² up to speed: light, arcade-quick.
- **Failure:** walking into a wall stops you; held 0.1 s against a ledge it climbs.
- **Cancel:** let go of the stick.
- **Tuning:** `feel.MOVE` (walk 3.2, run 6.8, accel, decel, turn 12 rad/s).
- **Status:** [unverified until played].

### Jump (stick-flick and button)
- **Intent:** get up or over.
- **First response:** the same frame on the button or flick [verified that each jumps: `qa/movement.js`]. 0.14 s coyote time after an edge; a press is remembered 0.12 s [unverified: no probe times these].
- **A / Ac / I / F:** crouch-free take-off / 1.1 m arc / landing: dust ring, shake, thud, and a MEDIUM buzz over 40% of a hard landing / settle.
- **Weight:** 22 m/s² gravity, a firm, short hop.
- **Failure:** short of a ledge, the hands still catch if it's within reach (climb).
- **Cancel:** none in the air.
- **Tuning:** `feel.JUMP`, `sound.land`, `sound.HAPTICS.landAt`.
- **Status:** [unverified until played].

### Climb
- **Intent:** up onto that.
- **First response:** after 0.1 s pushing into a ledge, hands up.
- **A / Ac / I / F:** hands up / haul, knee over / stand / 0.5 m past the edge.
- **Weight:** 0.45 s for a low ledge to 1.0 s at full 2.6 m reach.
- **Failure:** too tall: you stay facing the wall.
- **Cancel:** steer away before the push time.
- **Tuning:** `feel.CLIMB`.
- **Status:** [unverified until played].

### Swim
- **Intent:** cross the water.
- **First response:** float when the water is deep; slow strokes.
- **A / Ac / I / F:** splash entering / head and shoulders out / — / climb a bank to get out.
- **Weight:** slow by design.
- **Failure:** fire won't light and stone won't rise from deep water (hint shown once).
- **Cancel:** swim to a bank.
- **Tuning:** `world/WaterBodies.js` WADE/SWIM [debt: move to data].
- **Status:** [verified that it works: `qa/swim.js`] · feel [unverified until played].

### Glide
- **Intent:** don't fall, float down.
- **First response:** starts by itself when falling faster than 1.5 m/s with feet 0.6 m clear.
- **A / Ac / I / F:** — / arms out, sink at most 1.6 m/s, 1.35× ground speed / — / lands at the ground.
- **Sound and buzz:** a soft air loop while gliding.
- **Weight:** floaty on purpose.
- **Failure:** too low to start: an ordinary fall.
- **Cancel:** reach the ground.
- **Tuning:** `elements.GLIDE`, `sound.loops.glide`.
- **Status:** [verified that it starts and sinks: `qa/abilities.js`] · feel [unverified until played].

### Thermals
- **Intent:** ride the heat up.
- **First response:** while gliding over a fire within 2.2 m across and 9 m below, the lift is immediate.
- **Ac:** up to 3.5 m/s rise.
- **Failure:** off the column of heat, you sink again.
- **Tuning:** `elements.GLIDE.thermal*`.
- **Status:** [verified: `qa/abilities.js`] · feel [unverified until played].

---

## Earth

### Grab
- **Intent:** take that stone.
- **First response:** the stone lifts toward the finger at once (a 18 m/s cap). Earth's hold ring is cut in heavy blocks with a block glyph.
- **A / Ac / I / F:** hands reach / follows the finger / — / held low and wide, straining when heavy.
- **Sound and buzz:** grab tone (low for Earth), LIGHT buzz.
- **Weight:** what it lifts is Earth's Power (`data/growth.js`). Too heavy: WARNING buzz, strain sound, "too heavy".
- **Failure:** out of range (14 m): nothing answers, which is a gap [rec: a small "out of reach" cue].
- **Cancel:** lift the finger slowly to drop.
- **Tuning:** `elements.HOLD`, `elements.EARTH.range`, `sound.grab`, `HAPTICS`.
- **Status:** [verified that a press grabs and lifts: `qa/smoke.js`] · feel [unverified until played].

### Drag
- **Intent:** move it there.
- **First response:** follows the finger each frame within 8 m of the hands.
- **Weight:** a heavy thing lags more (physics).
- **Failure:** dragged past 14 m from the hero, it's let go.
- **Cancel:** slow release.
- **Tuning:** `elements.HOLD.reach/range/holdSpeed`.
- **Status:** [unverified until played].

### Flick-throw
- **Intent:** throw it there, hard.
- **First response:** it leaves on the release frame when the finger is moving at 900 px/s or more (velocity over the last 90 ms).
- **A / Ac / I / F:** — / arm whipped through on release / impact: flare, dust ring, shake, chips; thud pitched by mass, crunch; HEAVY or MEDIUM buzz within 16 m / arm carries across.
- **Sound and buzz:** a whoosh and a LIGHT buzz on the throw.
- **Weight:** 15–36 m/s by flick speed; assist bends within 10° (D-008).
- **Failure:** a miss still lands with full impact, so a miss reads as a miss, not as nothing.
- **Cancel:** move slowly and release: it drops.
- **Tuning:** `feel.GESTURE`, `elements.HOLD.throwMin/Max`, `feel.ASSIST`, `sound.impact`, `JUICE`.
- **Status:** [verified: one IMPACT, flare, ring and shake per hard landing, `qa/juice.js` §1; sound and buzz counted, `qa/juice.js` §6–7] · feel [unverified until played].

### Slow drop
- **Intent:** put it down.
- **First response:** release below flick speed: it falls.
- **I:** a light landing (impact by speed).
- **Tuning:** `feel.GESTURE.flickSpeed`.
- **Status:** [unverified until played].

### Catch
- **Intent:** snatch the stone thrown at me.
- **First response:** a touch within 90 px of a flying stone stops it in the hand. There is no slow motion.
- **A / Ac / I / F:** — / stops dead / flare at the chest, small shake, "caught" thunk, HEAVY buzz / held, ready to throw back.
- **Failure:** missed: it hits you (HURT: red flash, heavy buzz).
- **Tuning:** `elements.EARTH.catch.pickPx`, `sound.caught`.
- **Status:** [unverified: no probe catches a thrown stone; the yard only checks that catch is learned, `qa/yard.js`].

### Pull stone
- **Intent:** tear a stone out of the ground.
- **First response:** the hold ring appears after 0.2 s still; at 0.45 s a stone comes up into the hand.
- **A / Ac / I / F:** bent to the ground, lead hand down / stone tears up / ring of plates, small shake, crack, ground rumble / in the hand.
- **Failure:** a drag instead of a hold turns the camera.
- **Cancel:** lift before 0.45 s.
- **Tuning:** `elements.EARTH.pull`, `feel.TOUCH.ringAfter`, `sound.crack`.
- **Status:** [verified: `qa/abilities.js`, plates `qa/elementfx.js` §5] · feel [unverified until played].

### Raise stone
- **Intent:** a column, here.
- **First response:** ring at 0.2 s; it rises at 0.8 s (or a second after the pull).
- **A / Ac / I / F:** both palms lifting, legs driving / rises at 1.8 m/s and keeps rising while held / plates lever up, rumble, HEAVY buzz within 16 m / settles; sinks after 25 s.
- **Weight:** slow enough to ride.
- **Failure:** won't rise through a wall or another column; three at most.
- **Cancel:** lift the finger to stop it rising.
- **Tuning:** `elements.EARTH.raise`.
- **Status:** [verified: `qa/abilities.js`, `qa/elementfx.js` §5] · feel [unverified until played].

---

## Fire

### Ignite (hold)
- **Intent:** set that alight.
- **First response:** Fire's ring (thin teeth, flame glyph) fills over the material's hold, 0.25–0.6 s; the hands punch a jet at it.
- **A / Ac / I / F:** jet from the hands / it catches / ignite whump, LIGHT tick at the ring, MEDIUM when full / crackle loop grows with burning count.
- **Failure:** in deep water it won't light.
- **Cancel:** lift before the ring fills.
- **Tuning:** `data/materials.js` (each material's `change.hold`), `elements.FLAME`, `sound.ignite`, `sound.loops.fire`.
- **Status:** [verified that a player ignite lights: `qa/core.js`] · feel [unverified until played].

### Pull flame
- **Intent:** take fire from a fire.
- **First response:** 0.25 s hold on something burning: a fireball comes away in the hand.
- **F:** cupped up front, fist cocked.
- **Tuning:** `data/materials.js whenBurning.hold`, `elements.FIRE`.
- **Status:** [unverified until played].

### Fireball
- **Intent:** throw fire.
- **First response:** as a flick-throw.
- **I:** a blast flare and shake when it bursts; things in reach catch.
- **Weight:** light and fast.
- **Failure:** it gutters out after 4 s in flight, or 1.5 s after a slow drop.
- **Tuning:** `elements.FIRE.fireball*`, `droppedLife`.
- **Status:** [verified: `qa/elementfx.js` §2 shell] · feel [unverified until played].

### Flame jet
- **Intent:** burn that, now.
- **First response:** the jet runs from the hands at 16 m/s when holding on a creature or a burnable.
- **Ac:** 40 damage per second; sprays and catches nearby things.
- **Sound and buzz:** fire loop.
- **Failure:** out of 12 m range: nothing.
- **Tuning:** `elements.FLAME`.
- **Status:** [verified: `qa/elementfx.js` §3] · feel [unverified until played].

### Heat stone → lava
- **Intent:** make the stone molten.
- **First response:** hold a held stone still for 1.5 s: the ring fills and the stone glows; past 1 it's molten (lava learned).
- **I:** bursts into a 2.2 m pool; shake; scorch.
- **Weight:** counts as excess in the ledger.
- **Tuning:** `elements.FIRE.rockHeat`, `elements.LAVA`.
- **Status:** [verified: `qa/abilities.js`] · feel [unverified until played].

---

## Water

### Stream
- **Intent:** draw water from there.
- **First response:** touching water lifts a stream (a flowing shader) that follows the finger.
- **Sound and buzz:** stream loop.
- **A / Ac / I / F:** both arms flow / pushes light things, wears timber / splash / ends when let go.
- **Failure:** stretched past 8 m from the source, or the hero 16 m away: it lets go.
- **Cancel:** lift the finger.
- **Tuning:** `elements.WATER`, `sound.loops.stream`.
- **Status:** [verified: `qa/cistern.js`, `qa/elementfx.js` §1] · feel [unverified until played].

### Yank to orb
- **Intent:** tear a ball of water free.
- **First response:** a deliberate 2000 px/s pull away from the basin, measured over 80 ms.
- **Failure:** a gentler move just aims the stream.
- **Tuning:** `feel.TOUCH.yankPx/yankWindow`.
- **Status:** [unverified until played] [rec: watch for missed yanks on the phone].

### Throw orb
- **Intent:** splash that.
- **First response:** as a flick.
- **I:** a 2 m burst, splash sound and a wet decal.
- **Failure:** it falls apart after 4 s.
- **Tuning:** `elements.WATER.splash*`, `orb*`.
- **Status:** [unverified until played].

### Douse
- **Intent:** put that fire out.
- **First response:** stream on a burning thing: out after 0.8 s of steady water, with a hiss.
- **Tuning:** `elements.FIRE.douseTime`, `sound.hiss`.
- **Status:** [verified: `qa/cistern.js`] · feel [unverified until played].

### Drive a wheel
- **Intent:** turn the mill with water.
- **First response:** a stream on the wheel turns it (scene objects, `scene/Catalog.js`).
- **Status:** [verified that a held stream turns the sluice wheel and raises the gate: `qa/cistern.js` §4] · feel [unverified until played].

---

## Air

### Wind
- **Intent:** push air there.
- **First response:** a finger on the hero then dragged gives a steady 7 m cone of wind; light things move; a young fire goes out, an older one flares.
- **Sound and buzz:** wind loop.
- **A / Ac / I / F:** wide circles of the arms / ribbons / — / ribbons fade.
- **Tuning:** `elements.AIR.wind*`, `feel.TOUCH`, `sound.loops.wind`.
- **Status:** [verified: `qa/elementfx.js` §4] · feel [unverified until played].

### Gust
- **Intent:** shove.
- **First response:** a flick off the hero: a 9 m burst of 6 m/s.
- **I:** a gust sound; nearly-broken planks give.
- **Tuning:** `elements.AIR.gust*`, `sound.gust`.
- **Status:** [verified that it plays once: `qa/juice.js` §6] · feel [unverified until played].

---

## Combinations

### Ice (stream + touch the hero)
- **First response:** the arc freezes at once.
- **I:** an ice flare and ring; notes; creatures locked 5 s.
- **Failure:** a hard throw breaks a segment (shatter sound).
- **Tuning:** `elements.ICE`, `sound.ice`, `sound.shatter`.
- **Status:** [verified: `qa/abilities.js`] · feel [unverified until played].

### Mud (stream + touch ground)
- **First response:** a 2.4 m patch where the water lands, with a squelch; a third of normal speed.
- **Tuning:** `elements.MUD`.
- **Status:** [verified: `qa/abilities.js`] · feel [unverified until played].

### Firestorm (fireball + touch the hero)
- **First response:** a 10 m cone of flame at once.
- **I:** a big blast flare and shake, HEAVY buzz.
- **Weight:** four or more lit at once is excess.
- **Tuning:** `elements.FIRESTORM`.
- **Status:** [verified: `qa/abilities.js`] · feel [unverified until played].

### Lava
- See Heat stone → lava.

---

## Camera, aim, taps and rings

### Camera
- **Intent:** look around.
- **First response:** a drag on open ground turns it the same frame; pinch for distance.
- **Rule:** it never passes through solids.
- **Tuning:** `feel.CAMERA`.
- **Status:** [unverified: no probe turns the camera] · the camera pass is §3.3 item 5, after this one.

### Aim assist
- **Intent:** hit what I nearly aimed at.
- **Modes:**
  - Off: none.
  - Assist: bends within 10°.
  - Lock: a ring on the target and a 40° cone.
- **Tuning:** `feel.ASSIST` (D-008).
- **Status:** [verified: `qa/controls.js`] · feel [unverified until played].

### Door tap
- **Intent:** open it.
- **First response:** a tap within 4 m.
- **Sound:** a door sound.
- **Failure:** further away, nothing [rec: a "too far" cue].
- **Tuning:** `feel.TOUCH.doorRange`.
- **Status:** [unverified: no probe taps a door at range; the forge's door is opened by the script, `qa/forge.js`].

### Talk tap
- **Intent:** speak to them.
- **First response:** a tap on a person opens the line.
- **Sound:** loops and the bed duck under dialogue.
- **Status:** [verified: `qa/talk.js`, ducking in `qa/juice.js` §6] · feel [unverified until played].

### Every hold ring
- **Intent:** this is charging.
- **First response:** appears after 0.2 s still. It fills at the finger in the element's colour, cut and glyph, with a hum that rises with progress.
- **Buzz:** a LIGHT tick when it appears, MEDIUM when full; it pulses while full.
- **Cancel:** lift, or move more than 10 px (that becomes a drag).
- **Tuning:** `feel.TOUCH.ringAfter/movePx`, `data/cues.js`, `sound.loops.hold`.
- **Status:** [verified that the shape differs: `qa/unit.mjs`, `qa/elementfx.js` §6] · readability [unverified until played].

## Fighting creatures (D-032)

### Seeing a blow coming
- **Intent:** I can tell which creature is about to strike, and when.
- **First response:** 0.5 s before a lunge or a dive, the creature glows orange, brighter as it nears; a Thornhound also drops its head. The Bristleback paws the ground for 0.9 s.
- **Off screen:** an orange chevron at the screen's edge points at a creature winding up out of view, within 16 m.
- **Crowds:** at most two creatures strike at you at once (attack tokens); the others circle, ready.
- **Tuning:** `data/combat.js` (`COMBAT.tell`, `tokens`, `threat`).
- **Status:** [verified that the glow, the crouch, the mark and the cap work: `qa/battle.js`] · readable under a thumb [unverified until played].

### Landing a blow on a creature
- **Intent:** I hit it, and I can see I did.
- **First response:** the creature flashes white-hot for 0.15 s and the element's colour flares where it stands (once every 0.15 s at most). Over 4 damage an animal is pushed back, less the heavier it is, and rocks back for 0.18 s (a Wielder doesn't: the arena's states answer for people). Over 24 damage, the world holds still 25 ms. A kill rings the ground and puffs dust.
- **Tuning:** `data/combat.js` (`COMBAT.hit`, `kill`), `art/Juice.js` (`JUICE.stop.heavy`).
- **Status:** [verified that it fires: `qa/battle.js`] · [unverified until played].

## Debt found
- `world/WaterBodies.js` (WADE, SWIM) keeps its tuning beside its code. (JUICE, VITALS, TRUCE and FLEE_GONE moved into `src/data/` on 2026-12-23.) Move them to `src/data/` in a later pass.
- No probe covers the yank-to-orb threshold, catching a thrown stone, a door tapped at range, turning the camera, or the throw's follow-through timing.
