const assert = require('node:assert/strict')
const { test } = require('node:test')
const { BASE, BOSS, FACE, PROOF } = require('../.test-build/config.js')
const { createCatalog, parseCatalog } = require('../.test-build/avatar/catalog.js')
const { createOutfit, eligibleWearables, bossWearables } = require('../.test-build/avatar/outfit.js')

const male = BASE + 'BaseMale'
const bodies = [male.toLowerCase()]
const jacket = BASE + 'sport_jacket'
const shoes = BASE + 'sport_colored_shoes'
const trousers = BASE + 'grey_joggers'
const piercing = BASE + 'punk_piercing'
const categories = new Map([
  [jacket, { category: 'upper_body', name: 'Jacket', bodies }],
  [shoes, { category: 'feet', name: 'Shoes', bodies }],
  [trousers, { category: 'lower_body', name: 'Joggers', bodies }],
  [piercing, { category: 'earring', name: 'Piercing', bodies }],
])
const lookup = async () => categories
const profile = (...urns) => ({
  playerId: 'test-avatar',
  appearance: { bodyShape: male, skinColor: { r: 0.3, g: 0.2, b: 0.1 } },
  wearables: urns.map((urn) => ({ urn, visible: true })),
})

function fixture() {
  const calls = []
  const outfit = createOutfit({
    writePlayer: (appearance, wearables) => calls.push(['writePlayer', appearance, wearables]),
    clearPlayer: () => calls.push(['clearPlayer']),
    writeBoss: (_appearance, wearables) => calls.push(['writeBoss', wearables]),
    resetBoss: () => calls.push(['resetBoss']),
  })
  return { outfit, calls }
}

test('visible garments transfer in category order and cooldown prevents double steal', async () => {
  const { outfit, calls } = fixture()
  await outfit.start(profile(shoes, jacket, trousers), lookup)
  assert.equal(outfit.steal(0).urn, jacket)
  assert.equal(outfit.steal(1.49), undefined)
  assert.equal(outfit.steal(1.5).urn, shoes)
  assert.equal(calls.filter(([type]) => type === 'writePlayer').length, 2)
  assert.deepEqual(calls[0][2], [shoes, trousers])
  assert.deepEqual(calls[0][1].skinColor, profile().appearance.skinColor)
  assert.ok(calls[1][1].includes(jacket))
  assert.ok(!calls[1][1].includes(BOSS.baseClothes[0].urn))
})

test('categories fail closed for hidden, unknown, protected face, hair and skin', () => {
  const hair = BASE + 'semi_afro'
  const skin = BASE + 'cyber_shell'
  const mask = BASE + 'costume_mask'
  const eye = FACE[0]
  const all = new Map(categories)
  all.set(hair, { category: 'hair', name: '', bodies })
  all.set(eye, { category: 'eyes', name: '', bodies })
  all.set(skin, { category: 'skin', name: '', bodies })
  all.set(mask, { category: 'mask', name: '', bodies })
  const snapshot = profile(jacket, shoes, piercing, hair, eye, skin, mask, BASE + 'unknown')
  snapshot.wearables[0].visible = false
  snapshot.wearables[1].visible = undefined
  assert.deepEqual(eligibleWearables(snapshot, all).map(({ urn }) => urn), [piercing])
})

test('zero items uses simulated practice health and one through three use their real count', async () => {
  for (let count = 0; count <= 3; count++) {
    const { outfit, calls } = fixture()
    const match = await outfit.start(profile(...[jacket, shoes, trousers].slice(0, count)), lookup)
    assert.equal(match.practice, count === 0)
    assert.equal(match.items.length, count || PROOF.practiceSlots)
    const item = outfit.steal(0)
    if (count === 0) {
      assert.equal(item.urn, undefined)
      assert.equal(calls.length, 0)
    }
  }
})

test('last steal uses a non-empty face set and repeated restore is idempotent', async () => {
  const { outfit, calls } = fixture()
  await outfit.start(profile(jacket), lookup)
  outfit.steal(0)
  assert.deepEqual(calls[0][2], FACE)
  outfit.restoreOutfit()
  outfit.restoreOutfit()
  assert.deepEqual(calls.slice(-2), [['clearPlayer'], ['resetBoss']])
  assert.equal(calls.length, 4)
  assert.equal(outfit.overrideCleared, true)
})

test('return uses the exact linked item and restores its boss category', async () => {
  const { outfit, calls } = fixture()
  await outfit.start(profile(jacket, shoes, trousers, piercing), lookup)
  outfit.steal(0)
  outfit.steal(2)
  outfit.steal(4)
  assert.ok(calls.at(-1)[1].includes(trousers))
  assert.ok(!calls.at(-1)[1].includes(BOSS.baseClothes[1].urn))
  assert.equal(outfit.returnItem(trousers).urn, trousers)
  assert.deepEqual(calls.at(-2)[2], [trousers, piercing])
  assert.ok(calls.at(-1)[1].includes(BOSS.baseClothes[1].urn))
  assert.ok(calls.at(-1)[1].includes(jacket))
  assert.equal(outfit.returnItem(trousers), undefined)
  assert.equal(bossWearables([]).length, FACE.length + BOSS.baseClothes.length)
})

test('each match takes a fresh immutable snapshot and ignores late lookup from a prior match', async () => {
  const { outfit } = fixture()
  let resolve
  const old = outfit.start(profile(jacket), () => new Promise((done) => { resolve = done }))
  outfit.restoreOutfit()
  const snapshot = profile(shoes)
  const fresh = outfit.start(snapshot, lookup)
  snapshot.wearables[0].urn = jacket
  snapshot.appearance.skinColor.r = 1
  await fresh
  resolve(categories)
  assert.equal(await old, undefined)
  assert.equal(outfit.match.items[0].urn, shoes)
  assert.equal(outfit.match.snapshot.appearance.skinColor.r, 0.3)
})

test('two simultaneous local sessions leave the other session and its writer alone', async () => {
  const a = fixture()
  const b = fixture()
  await Promise.all([a.outfit.start(profile(jacket), lookup), b.outfit.start(profile(shoes), lookup)])
  a.outfit.steal(0)
  assert.equal(b.calls.length, 0)
  assert.equal(b.outfit.match.stolen.length, 0)
  b.outfit.steal(0)
  a.outfit.restoreOutfit()
  assert.equal(b.outfit.match.stolen[0].urn, shoes)
  assert.equal(b.calls.length, 2)
})

test('failed rendering clears the local override and invalidates the match', async () => {
  let cleared = 0
  let reset = 0
  const outfit = createOutfit({
    writePlayer() {},
    writeBoss() { throw new Error('write failed') },
    clearPlayer() { cleared++ },
    resetBoss() { reset++ },
  })
  await outfit.start(profile(jacket), lookup)
  assert.throws(() => outfit.steal(0), /write failed/)
  assert.equal(outfit.match, undefined)
  assert.equal(cleared, 1)
  assert.equal(reset, 1)
})

test('catalog validates matching URNs and caches accepted data', async () => {
  let requests = 0
  const item = { pointers: [jacket, shoes], metadata: { name: 'Verified jacket', data: {
    category: 'upper_body', representations: [{ bodyShapes: [male] }],
  } } }
  const catalog = createCatalog(async () => {
    requests++
    return { ok: true, json: async () => [item, null, { pointers: [trousers] }] }
  })
  assert.deepEqual([...parseCatalog([item, null], new Set([jacket])).keys()], [jacket])
  assert.equal((await catalog([jacket], () => true)).get(jacket).name, 'Verified jacket')
  assert.equal((await catalog([jacket], () => true)).get(jacket).name, 'Verified jacket')
  assert.equal(requests, 1)
})

test('catalog timeout and invalid JSON use only verified base fallback', async () => {
  const unknown = BASE + 'unverified'
  let passedTimeout
  const stalls = createCatalog((_url, options) => {
    passedTimeout = options.timeout
    return new Promise(() => {})
  }, 15)
  const badJson = createCatalog(async () => ({ ok: true, json: async () => JSON.parse('{') }))
  for (const load of [stalls, badJson]) {
    const result = await load([unknown, jacket], () => true)
    assert.equal(result.has(unknown), false)
    assert.equal(result.get(jacket).category, 'upper_body')
  }
  assert.equal(passedTimeout, 15)
})
