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

The first deployed proof is available at commit `14319b2`. The current local outfit test begins after selecting **START TEST**. Press **E** to transfer one eligible item, **RECOVER LAST** to return the most recent one, or **END TEST** to restore the full profile. **V** switches camera mode. Players with no verified visible items can try practice slots without changing their appearance.

Outfit changes apply only inside the scene on the local player. The catalog request uses SDK7's native three-second timeout. Unverified categories and items with missing visibility are ineligible. Explorer reports the platform to the scene, so the UI displays the minimum required desktop version.

The proof passed in local preview on Decentraland Explorer v0.200.0-alpha with SDK 7.35.0. The jacket, sneakers, joggers and ear piercing all transferred within 0.6 seconds in the captured checks. No bare flicker was observed in the sampled frames.

The same four transfers and full restore passed on `rgl32.dcl.eth`. In that first deployed build, THE STYLIST's starter `brown_pants` did not render. The replacement `trash_jean` is catalog-verified for both base body shapes. In local Explorer preview, the starter jeans rendered, the stolen grey joggers replaced them, and recovering the joggers restored the jeans.

## First World test

Run this command from the project root and sign in the browser with the wallet authorized for the World. Once upload completes, open `rgl32.dcl.eth` in the desktop app and repeat the proof.

```sh
npm run deploy -- --target-content https://worlds-content-server.decentraland.org
```
