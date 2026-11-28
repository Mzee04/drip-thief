# Scene verification

The production build type-checks and bundles the SDK 7.35.0 scene. GitHub Actions installs the locked dependencies on Node.js 22 and runs the build and tests.

## Four-parcel budget

| Resource | DRIP THIEF | Limit or target |
| --- | ---: | ---: |
| Primitive triangles | 9,176 with every pooled mesh counted | 40,000 |
| Authored and pooled 3D entities | Under 300 | 800 |
| Primitive mesh bodies | 279 with every pooled mesh counted | 1,200 |
| Scene material variants | At most 39 | 46 |
| Material textures | 0 | 23 |
| Upload files | 12 | 800 |
| Largest upload file | About 0.51 MB | 50 MB |
| Total upload size | About 1.0 MB | 30 MB project target |

The geometry figures come from the scene composite and runtime pools. The total covers 248 boxes at 12 triangles and 31 cylinders at 200 triangles each, including effects that are never visible together. Avatars, Explorer UI, text glyphs and Explorer internals are outside this primitive count. Materials count distinct authored values. Upload sizes come from the same SDK file selection logic used by the deploy command, after a production build. The World thumbnail is included in the upload size.

[Decentraland scene limits](https://docs.decentraland.org/creator/scenes-sdk7/optimizing/scene-limitations) · [Desktop cylinder generator](https://github.com/decentraland/unity-explorer/blob/dev/Explorer/Assets/DCL/Infrastructure/Utility/Primitives/CylinderVariantsFactory.cs)

## Test coverage

- Automated tests exercise the three attack shapes, warning duration, single-hit and counter windows, phase changes, win, defeat, timeout and score. Simulated clears with one or four eligible items and up to one missed counter take three to four minutes.
- Outfit tests cover exact-item recovery, duplicate-hit prevention, hidden and protected wearables, zero to three eligible items, two independent local sessions, a fresh snapshot on replay and repeated restore.
- Category lookup tests cover malformed JSON, timeout, validated catalog entries and the base-wearable fallback.
- The original outfit-swap proof passed on the live World. The full game was tested in local desktop Explorer with raw assets and landscape terrain disabled.

## Release playtest

- Collected all 24 tags across three phases in **3:13**, earning rank S. The entrance was out of view during the victory orbit, and the result showed the restored outfit. Selecting Play Again started a new fight with 24 tags. The replay advanced through attacks without a performance alert in that session. Frame times were not measured.
- Mouse pickup reduced the tag count from 24 to 23 before the collider warning fix. After that fix, a local SDK check verified that pointer input consumed one tag per event over three reuse cycles. In Explorer, leaving while the Stylist wore a stolen item restored the player's original outfit on re-entry. The next fight allowed five pickups with E. A post-fix mouse retest in Explorer remains open.
- The Explorer scene console showed zero errors after the price tag collider fix. New collider warnings did not appear after reloading and playing. The pinned SDK's React ECS wrapper still logs a `localeChanged` subscription deprecation during startup.
- A second desktop instance reached the account screen. A fresh guest run and a two-client Explorer run are still pending. A local preview with two desktop clients requires a different signed-in account in each window. [Decentraland preview guide](https://github.com/decentraland/docs/blob/main/creator/sdk7/getting-started/preview-scene.md)

## Two-player isolation

Each Explorer runs its own scene, including the Stylist, fight state, score and HUD. Neither the arena composite nor the fight uses Decentraland's scene synchronization. The scene reads and overrides `engine.PlayerEntity`, and ignores leave events from other players during a local fight. [Decentraland multiplayer documentation](https://docs.decentraland.org/creator/scenes-sdk7/networking/serverless-multiplayer)

The automated tests run the scene entry point and authored arena in two isolated SDK runtimes and give each runtime a local player and a visible peer. They check that theft, tags, boss motion and a departure affect only the local fight. They also run two staggered clears, verify the two HUDs retain different scores, and check that both clears take three to four minutes.
