# Playtest 02: sound, haptics, the element shapes (device stop, phase `feel`)

**For:** Caleb, on the iPhone 15. **About 15 minutes.** `docs/FEEL.md` has a card for every verb if one feels off.

**Build:**
- Run the branch `claude/director-feel-20261213` with `npm run serve`, and open it on the phone over the same network.
- Or use the Pages site once PR #6 is merged.

**Before you start:**
- Turn the **silent switch off** and put the volume about halfway. The game's sound follows the switch [assumption].
- Turn Low Power Mode off, and make sure the phone isn't hot.

Score each line 1 to 5 on **Natural** (your thumb did it without thinking), **Readable** (you could tell what happened) and **Cool** (you wanted to do it again). Write one sentence for anything under 3.

## 1. Bench, before and after (3 min)

- **Before:** your `?bench` card from Playtest 01, or `?bench` on the main branch's Pages site. Paste it: ________
- **After:** `?bench` on this build. Paste it: ________
- The sound should cost almost nothing. Flag anything where the average fps or the 1% low dropped by more than 2.
- `?debug` shows the fps readout on any scene. It is now hidden without it, so check that the top right is clean on a normal load: [ ] clean

## 2. Sound (5 min): `?scene=courtyard`

The first touch turns the sound on (iOS needs one).

| Verb | Natural | Readable | Cool | Note |
|---|---|---|---|---|
| Throw a small rock, then a big one: the big one lands lower and louder | | | | |
| Pull a stone (hold still on open ground), then raise a column: crack, then rumble | | | | |
| Hold still on wood: the hum rises as the ring fills, then it catches | | | | |
| Let it burn: the crackle grows with the fire | | | | |
| Stream from water onto the fire: stream sound, then a hiss as it goes out | | | | |
| Wind and a gust off the hero | | | | |
| Ice (stream plus a finger on the hero), then break it with a throw | | | | |
| Things far away are quieter, and left and right sit on the correct side (headphones help) | | | | |

Is any sound **annoying after a minute**? Name it: ________

## 3. Talk and the bed (2 min): `?scene=verdant`

| Moment | Natural | Readable | Cool | Note |
|---|---|---|---|---|
| The ambient bed of the place: does it fit Verdant? | | | | |
| Talking to someone: the world goes quieter under the words, and comes back after | | | | |
| `?scene=saltmere`, then `?scene=forge`: does each place sound different? | | | | |

## 4. The element shapes (3 min): `?scene=courtyard`

Look at the ring under your finger, and at the badge in the top left:
- **Earth:** heavy blocks and a stacked-block glyph.
- **Fire:** thin teeth and a flame tip.
- **Water:** an unbroken band and a drop.
- **Air:** far-apart dashes and gust lines.

| Check | Natural | Readable | Cool | Note |
|---|---|---|---|---|
| A held rock heating (Earth to Fire): can you tell which is which without the colour? | | | | |
| The glyph is big enough to see past your thumb | | | | |
| The ring shows its cut, not a full band (Safari draws the mask) | | | | |

For a harder test, turn on **Settings › Accessibility › Display & Text Size › Color Filters › Red/Green**, repeat the first row, then turn the filter off.

## 5. Haptics (2 min): native app only

Safari on iPhone can't buzz, so this needs the app build. The haptics plugin is now in `package.json` (added 2026-12-13 at your yes). On the Mac, from this branch:

```
npm install && npm run ios
```

That syncs the plugin into the iOS project and opens Xcode. Build to the phone from there.

| Moment | Natural | Readable | Cool | Note |
|---|---|---|---|---|
| A light tick when you grab or the ring appears; a firmer one when it fills | | | | |
| A heavy thump when a big rock lands near you, or you catch one | | | | |
| It feels like weight, not noise | | | | |

`?nohaptics` turns it off, and `?mute` turns the sound off.

## 6. One line

The one thing that would make you want to show someone: ________
