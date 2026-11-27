# DRIP THIEF

**Bring your drip. Leave with it.** THE STYLIST steals pieces of your real Decentraland outfit. Grab the price tags to win them back. Built with SDK7 for GAME OVER 2026. AI-assisted and MIT licensed.

Requires the latest Decentraland desktop app, version 0.199.0 or later. The first test build runs the outfit swap proof. [Play in rgl32.dcl.eth](https://decentraland.org/jump?realm=rgl32.dcl.eth)

## Local preview

With Node.js 20 or later, run these commands from the project root.

```sh
npm ci
npm run build
npm run start
```

## Outfit swap proof

Use an avatar with at least four visible stealable items. The panel shows the profile URNs, visibility flags and the items transferred.

- **V** switches to third person if needed. **WASD** moves the player.
- Press **E** four times, checking that each item leaves the player and appears on THE STYLIST at 3× scale in about a second, without bare flicker.
- Press **F** to restore the full original outfit and reset THE STYLIST.
- Press **1** to apply the three base face wearables. Check that the player stays in base underwear and that their body shape and skin colour stay consistent. Press **F** again to restore the outfit.

The proof passed in local preview on Decentraland Explorer v0.200.0-alpha with SDK 7.35.0. The jacket, sneakers, joggers and ear piercing all transferred within 0.6 seconds in the captured checks. No bare flicker was observed in the sampled frames.

## First World test

Run this command from the project root and sign in the browser with the wallet authorized for the World. Once upload completes, open `rgl32.dcl.eth` in the desktop app and repeat the proof.

```sh
npm run deploy -- --target-content https://worlds-content-server.decentraland.org
```
