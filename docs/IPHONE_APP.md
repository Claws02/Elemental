# The iPhone app

The same game as the website, inside a native app (Capacitor 8). Nothing is loaded from the web but the online rooms: the app holds the whole game, so it plays with no signal. Decision D-060.

## What is there

| Part | Where |
|---|---|
| The Xcode project | `ios/App/App.xcodeproj` (iPhone, iOS 15 and up, any way round; app ID `com.clawengineering.elemental`) |
| The game's copy inside it | `ios/App/App/public`, made by `npm run cap:sync`, never committed |
| Saves | a second copy in the phone's own store, put back if iOS clears the first (`src/core/Keep.js`) |
| When something breaks | noted on the phone, and a way on (`src/core/Faults.js`) |
| A friend's link | the website's address, so they need no app (`invite` in `src/net/Link.js`) |
| Icon and launch mark | `assets/icon.svg`; `node scripts/icon.js` draws both |
| The check | `bash qa/app/run.sh` on a Mac, or the **iPhone app** workflow: builds it, runs it in the simulator, plays into a tournament |

If the workflow ends in *cancelled* with no steps, GitHub had no Mac free for 15 minutes and the app was never tried: press **Re-run jobs**.

## On your own iPhone

Needs a Mac with Xcode 26 or later, and Node 22. A free Apple account is enough; the app then works for 7 days before it has to be put on again.

```
npm ci
npm run ios
```

In Xcode: **App** > **Signing & Capabilities** > choose your team, pick your iPhone at the top, press Run.

## Before the App Store

1. **People.** Acts III to V played by a person; the playtests in `STATUS.md`; a few strangers from New Game to the credits.
2. **On a phone:** `?bench` has no address bar to be typed in here, so use the website for that; in the app, a whole story session for heat, sound after a call, and saves after a restart.
3. **A name.** Several games on the store already use "Elemental". The app ID can change until the first upload, not after.
4. **Online names** are typed by players and seen by others. Apple asks for a filter, a way to report and a way to block (guideline 1.2), or leave online out of the first version.
5. **Yours to do with Apple:** the developer account ($99 a year; alone, your legal name is the seller's), the privacy policy's address, the age questions, the privacy answers, screenshots, and sending it in.
