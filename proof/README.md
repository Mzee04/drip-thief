# DRIP THIEF outfit swap proof

This local SDK7 scene checks whether THE STYLIST can take wearables off the player's real avatar and show them on a 3× NPC. Requires the latest Decentraland desktop app (0.199.0 or later).

From this folder, run `npm ci`, `npm run build`, and `npm run start`. Use an avatar with at least four visible stealable items. The panel shows the profile URNs, visibility flags, and items taken during the test.

- **V** switches to third person if needed.
- **E** transfers one item. Press it four times, checking both avatars after each press.
- **F** removes the override and resets THE STYLIST.
- **1** applies only the three base face wearables. Check that the player stays in base underwear, then press **F** again.

The brief requires each item to leave the player in about one second without a bare frame and appear on THE STYLIST at 3× scale. The body shape and skin colour must stay consistent, and F must bring back the full profile outfit.

## Preview result

Passed on Decentraland Explorer v0.200.0-alpha with SDK 7.35.0 on 27 November 2026. The jacket, sneakers, joggers, and ear piercing each moved to THE STYLIST. All four transfers were visible in screenshots returned within 0.6 seconds of the key press. No bare flicker was observed in the sampled frames. The face-only state persisted with the player's body shape and skin colour intact, and F restored the full profile outfit after both sequences.
