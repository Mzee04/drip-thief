import { InputModifier, Physics, Transform, engine } from '@dcl/sdk/ecs'
import { movePlayerTo } from '~system/RestrictedActions'
import { ARENA, BATTLE } from '../config'
import type { Position } from './collisions'

export function playerPosition() {
  return Transform.getOrNull(engine.PlayerEntity)?.position
}

export function moveLocalPlayer(position: Position) {
  return movePlayerTo({
    newRelativePosition: position,
    cameraTarget: { x: ARENA.center.x, y: 2.3, z: ARENA.center.z + 5 },
  })
}

export function createMovement() {
  const player = engine.PlayerEntity
  let frozenUntil: number | undefined
  function release() {
    if (frozenUntil === undefined) return
    InputModifier.deleteFrom(player)
    frozenUntil = undefined
  }
  return {
    reset: release,
    freeze(until: number) {
      InputModifier.createOrReplace(player, { mode: { $case: 'standard', standard: { disableAll: true } } })
      frozenUntil = until
    },
    knockback(source: Position) { Physics.applyKnockbackToPlayer(source, BATTLE.chargeKnockback) },
    tick(seconds: number) {
      if (frozenUntil !== undefined && seconds >= frozenUntil) release()
    },
  }
}
