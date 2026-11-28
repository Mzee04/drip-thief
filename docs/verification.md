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

- Automated tests exercise the three attack shapes, warning duration, single-hit and counter windows, phase changes, win, defeat, timeout and score.
- Outfit tests cover exact-item recovery, duplicate-hit prevention, hidden and protected wearables, zero to three eligible items, two independent local sessions, a fresh snapshot on replay and repeated restore.
- Category lookup tests cover malformed JSON, timeout, validated catalog entries and the base-wearable fallback.
- The original outfit-swap proof passed on the live World. Local Explorer checks covered the arena, starting a fight, attack warnings, clothing theft, a dodge exposing a tag, defeat restoration and retry. The HUD was inspected at two desktop window sizes.
