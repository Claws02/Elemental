# Playtest 03: fights you can read (D-031)

**For:** Caleb, on the iPhone 15. **About 15 minutes.** The findings behind it are in `docs/AUDIT_BATTLE_2026-12.md`.

**Build:** the Pages site once the battle PR is merged into the default branch, or `npm run serve` on that branch and open it on the phone over the same network. Low Power Mode off, phone not hot, sound on.

Answer each line **yes** or **no**, and add a sentence for any no.

## 1. Bench first (2 min)

- `?bench`, then **Copy**, and paste the card here: ________
- This PR adds little to a frame; the new picture (D-028) may add more. Flag it if the average fps is under 55 or the 1% low under 40.

## 2. The creature arena (8 min): `?scene=arena`

Three Thornhounds to the left, a Bristleback behind them, four Emberwings to the right. Walk into the middle and fight however you like.

| | Yes / no | Note |
|---|---|---|
| Before a hound lunges, you see it glow orange and drop its head | | |
| You dodged at least one lunge because you saw it coming | | |
| A hit you took felt like your fault, not like it came from nowhere | | |
| With everything on you, it felt busy but fair (at most two blows land at once) | | |
| An orange arrow at the screen's edge showed you an attacker behind you, before it hit | | |
| You turned toward that arrow, or moved, because of it | | |
| Hitting a creature, you saw a flash of the element's colour on it | | |
| A kill looked like a kill (a ring on the ground and dust) | | |
| None of the effects got in the way of seeing the fight | | |

**Was it fun?** 1 to 5: ___ · **Too easy or too hard?** ___ · **One thing you'd change first:** ________

## 3. A story fight (4 min): `?scene=verdant`

Play on from where your save is until creatures attack you (the hounds on the road, the boar near the mill), and fight them. If none come within four minutes, skip this part.

| | Yes / no | Note |
|---|---|---|
| Same as the arena: you could read every blow before it landed | | |
| You stepped back and your health came all the way back too easily (eight seconds) | | |

## 4. Two decisions (1 min)

- **Tokens:** two creatures at once felt right ___ · too few, fights felt thin (try three) ___ · too many ___
- **The arena's breath ring** (D-030) is a cooldown in all but name, and D-003 says no cooldowns. Keep breath in the arena ___ · take it out ___
