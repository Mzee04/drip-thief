const assert = require('node:assert/strict')
const { createRequire } = require('node:module')
const { resolve } = require('node:path')
const { test } = require('node:test')
const { Script } = require('node:vm')
const requireFromSdk = createRequire(require.resolve('@dcl/sdk-commands/package.json'))
const { buildSync } = requireFromSdk('esbuild')
const metadata = require('../scene.json')
const { ARENA, BASE, BOSS } = require('../.test-build/config.js')

const ticksPerSecond = 10

// Load the scene entry point and the real SDK into a separate runtime for each
// player. Supply only the Explorer services needed for the local simulation.
const clientBundle = new Script(buildSync({
  stdin: {
    contents: `
      import scene from './assets/scene/main.composite'
      import { Composite, engine } from '@dcl/sdk/ecs'
      export * as ecs from '@dcl/sdk/ecs'
      export { main } from './src/index'
      export function loadArena() {
        Composite.instance(engine, { src: 'assets/scene/main.composite', composite: Composite.fromJson(scene) },
          { getCompositeOrNull: () => null }, { rootEntity: engine.RootEntity })
      }
    `,
    resolveDir: resolve(__dirname, '..'),
  },
  bundle: true,
  write: false,
  format: 'cjs',
  platform: 'node',
  loader: { '.composite': 'json' },
  external: ['~system/*'],
  define: { 'process.env.NODE_ENV': '"production"' },
}).outputFiles[0].text, { filename: 'drip-thief-test-client.cjs' })

const alice = { address: '0x' + '1'.repeat(40), clothes: ['sport_jacket', 'sport_colored_shoes'].map(urn) }
const bob = { address: '0x' + '2'.repeat(40), clothes: ['grey_joggers', 'punk_piercing'].map(urn) }

function urn(name) { return BASE + name }

function createClient(local, remote, {
  isPreview = true,
  getExplorerInformation = async () => ({ platform: 'desktop', agent: 'unity-explorer' }),
  profileLoaded = true,
} = {}) {
  const module = { exports: {} }
  const runtime = {
    getSceneInformation: async () => ({ metadataJson: JSON.stringify(metadata) }),
    getExplorerInformation,
    getRealm: async () => ({ realmInfo: { isPreview, isConnectedSceneRoom: true } }),
  }
  const explorer = {
    '~system/Runtime': runtime,
    '~system/EngineApi': { subscribe: async () => ({}) },
    '~system/RestrictedActions': {
      movePlayerTo: async ({ newRelativePosition }) => setPosition(newRelativePosition),
    },
  }
  clientBundle.runInNewContext({
    module, exports: module.exports, console, setTimeout, clearTimeout, setInterval, clearInterval, performance,
    fetch: async () => ({ ok: true, json: async () => [] }), // Exercise the verified base-wearable fallback.
    require(name) {
      assert.ok(Object.hasOwn(explorer, name), 'Unexpected Explorer service: ' + name)
      return explorer[name]
    },
  })
  const { ecs, loadArena, main } = module.exports
  const {
    AvatarBase, AvatarEquippedData, AvatarShape, InputAction, MeshCollider, PlayerIdentityData, PointerEvents,
    PointerEventType, PointerEventsResult, Transform, Tween, UiCanvasInformation, UiText, UiTransform, engine,
  } = ecs
  const player = engine.PlayerEntity
  loadArena()
  const [boss] = engine.getEntitiesByTag(BOSS.tag)
  const peer = engine.addEntity()

  function addAvatar(entity, profile, equipped = true) {
    Transform.create(entity, { position: ARENA.spawn })
    PlayerIdentityData.create(entity, { address: profile.address, isGuest: false })
    AvatarBase.create(entity, { bodyShapeUrn: urn('basemale'), name: profile.address })
    if (!equipped) return
    AvatarEquippedData.create(entity, {
      wearableUrns: profile.clothes,
      wearables: profile.clothes.map((wearable) => ({ urn: wearable, visible: true })),
      emoteUrns: [],
      forceRender: [],
    })
  }

  function setPosition(position) { Transform.getMutable(player).position = position }

  let timestamp = 0
  function press(entity, button) {
    PointerEventsResult.addValue(entity, { button, state: PointerEventType.PET_DOWN, timestamp: ++timestamp, tickNumber: timestamp })
  }

  addAvatar(player, local, profileLoaded)
  addAvatar(peer, remote)
  UiCanvasInformation.create(engine.RootEntity, { width: 1920, height: 1080, devicePixelRatio: 1 })
  main()

  return {
    step: () => engine.update(1 / ticksPerSecond),
    start: () => press(engine.RootEntity, InputAction.IA_PRIMARY),
    standOnPad() {
      const [pad] = engine.getEntitiesByTag(ARENA.startTag)
      setPosition(Transform.get(pad).position)
    },
    clickPad() {
      const [pad] = engine.getEntitiesByTag(ARENA.startTag)
      assert.ok(MeshCollider.get(pad).collisionMask & ecs.ColliderLayer.CL_POINTER)
      press(pad, InputAction.IA_POINTER)
    },
    clickButton(text) {
      const label = Array.from(engine.getEntitiesWith(UiText)).find(([, value]) => value.value === text)
      assert.ok(label, `Missing ${text} button label`)
      const button = UiTransform.get(label[0]).parent
      assert.ok(PointerEvents.has(button), `Missing input on the ${text} button`)
      press(button, InputAction.IA_POINTER)
    },
    setPosition,
    removePeer: () => AvatarBase.deleteFrom(peer), // Deliver the renderer's remote departure signal.
    playerOverride: () => AvatarShape.getOrNull(player),
    peerOverride: () => AvatarShape.getOrNull(peer),
    bossLook: () => Array.from(AvatarShape.get(boss).wearables),
    bossMoving: () => Tween.has(boss),
    hud: () => Array.from(engine.getEntitiesWith(UiText), ([, label]) => label.value),
    tagEntities: () => Array.from(engine.getEntitiesWith(PointerEvents), ([entity, events]) =>
      events.pointerEvents.some(({ eventInfo }) => eventInfo?.hoverText === 'GRAB TAG') ? entity : null,
    ).filter((entity) => entity !== null),
    clickTag: (entity) => press(entity, InputAction.IA_POINTER),
  }
}

const safe = { x: 24, y: 1, z: 6 }

async function stepUntil(clients, predicate, limit = 40) {
  for (let tick = 0; tick < limit * ticksPerSecond; tick++) {
    for (const client of clients) await client.step()
    if (predicate()) return
  }
  assert.fail('Timed out waiting for the fight state')
}

test('E on the pad starts the fight in a World with unrecognized Explorer metadata', async () => {
  const client = createClient(alice, bob, {
    isPreview: false,
    getExplorerInformation: async () => ({ platform: 'desktop', agent: 'another-explorer' }),
  })
  await client.step()
  client.standOnPad()
  client.start()
  await stepUntil([client], () => client.hud().includes('24 / 24 PRICE TAGS'), 10)
  assert.ok(client.hud().includes('OUTFIT INTEGRITY  2 / 2'))
})

test('the START button starts a World fight when client info and outfit data are unavailable', async () => {
  const client = createClient(alice, bob, {
    isPreview: false,
    getExplorerInformation: () => new Promise(() => {}),
    profileLoaded: false,
  })
  await client.step()
  assert.ok(client.hud().includes('CLOSE HOW TO PLAY'))
  client.clickButton('START')
  await stepUntil([client], () => client.hud().includes('PRACTICE SLOTS  4 / 4'), 10)
  assert.ok(client.hud().includes('24 / 24 PRICE TAGS'))
  await stepUntil([client], () => client.hud().includes('PRACTICE SLOTS  3 / 4'), 10)
  assert.equal(client.playerOverride(), null)
})

test('the authored start pad can be clicked in a World', async () => {
  const client = createClient(alice, bob, { isPreview: false })
  await client.step()
  client.clickPad()
  await stepUntil([client], () => client.hud().includes('24 / 24 PRICE TAGS'), 10)
})

test('two active players keep their outfits, bosses, health and tags isolated when one leaves', async () => {
  const a = createClient(alice, bob)
  const b = createClient(bob, alice)
  await stepUntil([a, b], () => [a, b].every((client) => client.hud().includes('START')))
  const starterLook = b.bossLook()
  a.start()
  await stepUntil([a, b], () => a.hud().includes('24 / 24 PRICE TAGS'))
  assert.ok(b.hud().includes('START'))
  assert.deepEqual(b.bossLook(), starterLook)

  b.start()
  await stepUntil([a, b], () => b.hud().includes('24 / 24 PRICE TAGS'))
  b.setPosition(safe)
  await stepUntil([a, b], () => b.tagEntities().length === 1)
  assert.ok(a.hud().includes('OUTFIT INTEGRITY  1 / 2'))
  assert.deepEqual(Array.from(a.playerOverride().wearables), [alice.clothes[1]])
  assert.ok(a.bossLook().includes(alice.clothes[0]))
  assert.equal(a.peerOverride(), null)
  assert.equal(b.playerOverride(), null)
  assert.equal(b.peerOverride(), null)
  assert.deepEqual(b.bossLook(), starterLook)
  assert.ok(b.hud().includes('OUTFIT INTEGRITY  2 / 2'))

  b.clickTag(b.tagEntities()[0])
  await stepUntil([a, b], () => b.hud().includes('23 / 24 PRICE TAGS'))
  assert.ok(a.hud().includes('24 / 24 PRICE TAGS'))

  a.setPosition({ ...ARENA.spawn, z: -1 })
  b.removePeer()
  await stepUntil([a, b], () => a.hud().includes('Fight ended. Your original appearance has been restored.'))
  assert.equal(a.playerOverride(), null)
  assert.deepEqual(a.bossLook(), starterLook)
  assert.ok(b.hud().includes('23 / 24 PRICE TAGS'))
  assert.ok(b.hud().includes('OUTFIT INTEGRITY  2 / 2'))
  assert.equal(b.playerOverride(), null)
  assert.deepEqual(b.bossLook(), starterLook)

  b.setPosition(ARENA.fightSpawn)
  await stepUntil([a, b], () => b.bossMoving())
  assert.equal(a.bossMoving(), false)
  await stepUntil([a, b], () => b.hud().includes('OUTFIT INTEGRITY  1 / 2'))
  assert.deepEqual(Array.from(b.playerOverride().wearables), [bob.clothes[1]])
  assert.ok(b.bossLook().includes(bob.clothes[0]))
  assert.equal(b.peerOverride(), null)
  assert.equal(a.playerOverride(), null)
  assert.deepEqual(a.bossLook(), starterLook)
  assert.ok(a.hud().includes('START'))
})

function dodgeAndCollect(client) {
  let dodgeUntil = 0
  return (elapsed) => {
    const warning = client.hud().some((label) => /(?:SCISSOR SWEEP|RUNWAY CHARGE|FLASH PHOTO)$/.test(label))
    if (warning) dodgeUntil = elapsed + 0.7
    client.setPosition(elapsed < dodgeUntil ? safe : { ...ARENA.fightSpawn, y: 1 })
    const [tag] = client.tagEntities()
    if (tag !== undefined) client.clickTag(tag)
  }
}

test('two scene runtimes finish with independent clear times and scores', async (t) => {
  const a = createClient(alice, bob)
  const b = createClient(bob, alice)
  await stepUntil([a, b], () => [a, b].every((client) => client.hud().includes('START')))
  a.start()
  const clearA = dodgeAndCollect(a)
  const clearB = dodgeAndCollect(b)
  const result = (client) => client.hud().find((label) => label.includes('SCORE'))
  const lateStart = 12
  let bWasHit = false
  let bRecovered = false
  let firstScore
  for (let tick = 0; tick <= (240 + lateStart) * ticksPerSecond; tick++) {
    const elapsed = tick / ticksPerSecond
    if (elapsed === lateStart) b.start()
    // Bob takes the first sweep and earns a recovery bonus when he takes his item back.
    bWasHit ||= b.playerOverride() !== null
    if (!firstScore) clearA(elapsed)
    if (bWasHit) clearB(elapsed)
    await a.step()
    await b.step()
    bRecovered ||= b.hud().includes('RECOVERED · Grey joggers')
    if (!firstScore && result(a)) {
      firstScore = result(a)
      assert.equal(result(b), undefined)
      assert.ok(b.hud().some((label) => label.endsWith('/ 24 PRICE TAGS')))
    }
    if (result(b)) break
  }
  const scoreB = result(b)
  assert.match(firstScore ?? '', /^TIME 3:[0-5]\d +SCORE \d+ +RANK [SA]$/)
  assert.match(scoreB ?? '', /^TIME 3:[0-5]\d +SCORE \d+ +RANK [SA]$/)
  assert.ok(bRecovered)
  assert.equal(result(a), firstScore)
  assert.notEqual(firstScore.match(/SCORE (\d+)/)[1], scoreB.match(/SCORE (\d+)/)[1])
  assert.equal(a.playerOverride(), null)
  assert.equal(b.playerOverride(), null)
  t.diagnostic(`Alice ${firstScore}, Bob ${scoreB}`)
})
