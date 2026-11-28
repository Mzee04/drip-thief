const assert = require('node:assert/strict')
const { test } = require('node:test')
const { createGameState } = require('../.test-build/game/state.js')
const { getExposedTagCount, outfitIsEmpty, getPhase, getRoundOutcome, TOTAL_TAGS } = require('../.test-build/game/health.js')
const { scoreMatch } = require('../.test-build/game/scoring.js')
const { createCombat, attackHits, planAttack } = require('../.test-build/game/combat.js')
const { ARENA, BATTLE } = require('../.test-build/config.js')

test('victory and defeat require restoration before replay', () => {
  const state = createGameState()
  state.enter('READY')
  for (const outcome of ['VICTORY', 'DEFEAT']) {
    state.enter('LOADING')
    state.enter('FIGHTING')
    state.enter(outcome)
    assert.throws(() => state.enter('READY'), /Invalid game transition/)
    state.enter('RESTORING')
    assert.throws(() => state.enter('FIGHTING'), /Invalid game transition/)
    state.enter('READY')
  }
})

test('phase and outcome boundaries use tags and actual outfit size', () => {
  assert.equal(TOTAL_TAGS, 24)
  assert.deepEqual([24, 17, 16, 9, 8, 0].map(getPhase), [1, 1, 2, 2, 3, 3])
  assert.equal(getExposedTagCount(24, false), 1)
  assert.equal(getExposedTagCount(24, true), 4)
  assert.equal(getExposedTagCount(18, true), 2)
  assert.equal(outfitIsEmpty(1, 1), true)
  assert.equal(outfitIsEmpty(3, 2), false)
})

test('the last tag wins, an empty outfit loses, and timeout loses with items intact', () => {
  assert.equal(getRoundOutcome(1, 1, 4, 3), undefined)
  assert.equal(getRoundOutcome(0, 1, 4, 3), 'VICTORY')
  assert.equal(getRoundOutcome(1, 1, 4, 4), 'DEFEAT')
  assert.equal(getRoundOutcome(1, 0, 4, 0), 'DEFEAT')
  assert.equal(getRoundOutcome(0, 0, 4, 0), 'DEFEAT')
})

test('clear ranks and time bonus observe the five-minute cap', () => {
  assert.equal(scoreMatch('VICTORY', 199, TOTAL_TAGS, 0).rank, 'S')
  assert.equal(scoreMatch('VICTORY', 200, TOTAL_TAGS, 0).rank, 'A')
  assert.equal(scoreMatch('VICTORY', 240, TOTAL_TAGS, 0).rank, 'B')
  assert.equal(scoreMatch('DEFEAT', 400, 3, 2).elapsed, 300)
  assert.equal(scoreMatch('DEFEAT', 80, 3, 2).points, 350)
})

test('Scissor Sweep can be jumped or cleared by reaching the outside', () => {
  const origin = ARENA.center
  const player = { ...origin, z: origin.z - 5 }
  const attack = planAttack('sweep', origin, player)
  assert.equal(attackHits(attack, player, 0, 1), true)
  assert.equal(attackHits(attack, { ...player, y: 1 }, 0, 1), false)
  assert.equal(attackHits(attack, { ...player, z: player.z - BATTLE.sweepRadius }, 0, 1), false)
})

test('Runway Charge is locked to its marked lane and can be dodged sideways', () => {
  const origin = ARENA.center
  const target = { ...origin, z: origin.z - 6 }
  const attack = planAttack('charge', origin, target)
  assert.ok(Math.abs(attack.endpoint.z - ARENA.safeMin) < 1e-9)
  assert.equal(attackHits(attack, target, 0, 1), true)
  assert.equal(attackHits(attack, { ...target, x: target.x + 2 }, 0, 1), false)
})

test('Flash Photo marks distinct zones and an unmarked gap is safe', () => {
  const origin = ARENA.center
  const target = { ...origin, z: origin.z - 6 }
  const attack = planAttack('photo', origin, target)
  assert.equal(attack.zones.length, 3)
  assert.ok(attack.zones.every((zone) => attackHits(attack, zone, 0, 1)))
  assert.equal(attackHits(attack, { ...target, z: target.z - 3 }, 0, 1), false)
})

test('combat gives the full warning and emits at most one hit in its active window', () => {
  let hits = 0
  let warningAt = 0
  let activeAt = 0
  let now = 0
  const combat = createCombat({
    warning: () => { warningAt = now },
    active: () => { activeAt = now },
    hit: () => { hits++ },
    counter() {},
    recovery() {},
    frame() {},
  })
  const player = { ...ARENA.center, z: ARENA.center.z - 4 }
  for (let tick = 0; tick < 300 && combat.stage !== 'recovery'; tick++) {
    now += 0.01
    combat.tick(0.01, 1, 4, ARENA.center, player)
    if (combat.stage === 'warning') assert.equal(hits, 0)
  }
  assert.ok(activeAt - warningAt >= BATTLE.warningSeconds - 1e-9)
  assert.equal(hits, 1)
})

test('a dodge opens a protected counter window', () => {
  let hits = 0
  let counters = 0
  const combat = createCombat({
    warning() {},
    active() {},
    hit: () => { hits++ },
    counter: () => { counters++ },
    recovery() {},
    frame() {},
  })
  const safe = { ...ARENA.center, y: 1 }
  for (let tick = 0; tick < 30; tick++) combat.tick(0.1, 1, 4, ARENA.center, safe)
  assert.equal(combat.stage, 'counter')
  for (let tick = 0; tick < 10; tick++) combat.tick(0.1, 1, 4, ARENA.center, ARENA.center)
  assert.equal(counters, 1)
  assert.equal(hits, 0)
})

test('a clear with all tags collected or one missed counter takes three to four minutes', () => {
  for (const skipFirst of [false, true]) {
    for (const outfitSize of [1, 4]) {
      let tags = TOTAL_TAGS
      let elapsed = BATTLE.countdownSeconds
      let counters = 0
      const attacks = new Set()
      const combat = createCombat({
        warning: (plan) => { attacks.add(plan.kind) },
        active() {},
        hit: () => assert.fail('The sidestep should stay clear of every attack'),
        counter(plan) {
          if (counters++ === 0 && skipFirst) return
          tags -= getExposedTagCount(tags, plan.kind === 'charge')
        },
        recovery() {},
        frame() {},
      })
      const bait = { x: 16, y: 0.15, z: 10 }
      const safe = { x: 24, y: 0.15, z: 6 }
      while (tags > 0 && elapsed < 240) {
        elapsed += 0.02
        combat.tick(0.02, getPhase(tags), outfitSize, ARENA.center, combat.stage === 'active' ? safe : bait)
      }
      assert.equal(tags, 0)
      assert.deepEqual([...attacks], ['sweep', 'charge', 'photo'])
      assert.ok(elapsed >= 180 && elapsed < 240, 'Clear took ' + elapsed.toFixed(2) + ' seconds')
    }
  }
})
