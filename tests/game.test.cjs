const assert = require('node:assert/strict')
const { test } = require('node:test')
const { createGameState } = require('../.test-build/game/state.js')
const { outfitIsEmpty, getPhase, TOTAL_TAGS } = require('../.test-build/game/health.js')
const { scoreMatch } = require('../.test-build/game/scoring.js')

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
  assert.equal(TOTAL_TAGS, 12)
  assert.deepEqual([12, 9, 8, 5, 4, 0].map(getPhase), [1, 1, 2, 2, 3, 3])
  assert.equal(outfitIsEmpty(1, 1), true)
  assert.equal(outfitIsEmpty(3, 2), false)
})

test('clear ranks and time bonus observe the five-minute cap', () => {
  assert.equal(scoreMatch('VICTORY', 149, 12, 0).rank, 'S')
  assert.equal(scoreMatch('VICTORY', 150, 12, 0).rank, 'A')
  assert.equal(scoreMatch('VICTORY', 210, 12, 0).rank, 'B')
  assert.equal(scoreMatch('DEFEAT', 400, 3, 2).elapsed, 300)
  assert.equal(scoreMatch('DEFEAT', 80, 3, 2).points, 350)
})
