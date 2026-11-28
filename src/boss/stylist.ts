import { AvatarShape, Transform, Tween, engine, type Entity } from '@dcl/sdk/ecs'
import { Quaternion } from '@dcl/sdk/math'
import { bossWearables, type Appearance } from '../avatar/outfit'
import { ARENA, BATTLE, BOSS, FX } from '../config'
import { distanceXZ, type Position } from '../systems/collisions'
import { createDizzyRing } from './abilities'

export function findStylist() {
  for (const boss of engine.getEntitiesByTag(BOSS.tag)) if (AvatarShape.has(boss)) return boss
  throw new Error('Scene is missing the Stylist avatar tag')
}

export function createBossWardrobe(entity: Entity) {
  const baseBody = AvatarShape.get(entity).bodyShape
  const baseLook = bossWearables([])

  return {
    writeBoss(appearance: Appearance, wearables: string[]) {
      const shape = AvatarShape.getMutable(entity)
      shape.bodyShape = appearance.bodyShape
      shape.wearables = wearables
    },
    resetBoss() {
      const shape = AvatarShape.getMutable(entity)
      shape.bodyShape = baseBody
      shape.wearables = baseLook
    },
  }
}

export function createStylistMotion(entity: Entity) {
  const home = { ...Transform.get(entity).position }
  const homeRotation = { ...Transform.get(entity).rotation }
  const dizzy = createDizzyRing()
  let movingUntil = 0
  let nextAnimation = 0
  let nextPose = BATTLE.tasteDelaySeconds
  let expression = 0
  let stunSince: number | undefined

  function emote(id: string) {
    const avatar = AvatarShape.getMutable(entity)
    avatar.expressionTriggerId = id
    avatar.expressionTriggerTimestamp = ++expression
  }
  return {
    position() { return { ...Transform.get(entity).position } },
    move(to: Position, now: number, duration = BATTLE.motionSeconds) {
      Tween.setMove(entity, Transform.get(entity).position, to, duration * 1000)
      movingUntil = now + duration
    },
    stun(now: number) { stunSince = now },
    endStun() {
      stunSince = undefined
      dizzy.hide()
    },
    emote,
    reset() {
      Tween.deleteFrom(entity)
      const transform = Transform.getMutable(entity)
      transform.position = { ...home }
      transform.rotation = { ...homeRotation }
      stunSince = undefined
      movingUntil = 0
      dizzy.hide()
    },
    tick(now: number, target: Position, fighting: boolean) {
      if (now < movingUntil || now < nextAnimation) return
      nextAnimation = now + FX.updateSeconds
      if (Tween.has(entity)) Tween.deleteFrom(entity)
      const position = Transform.get(entity).position
      const delta = { x: target.x, y: position.y, z: target.z }
      if (stunSince !== undefined) dizzy.orbit(position, now - stunSince)
      if (distanceXZ(position, delta) > 0.05) {
        const look = Quaternion.fromLookAt(position, delta)
        const tilt = stunSince === undefined ? look : Quaternion.multiply(look,
          Quaternion.fromEulerDegrees(0, 0, BATTLE.crashTilt))
        const rotation = Transform.get(entity).rotation
        const similarity = Math.abs(rotation.x * tilt.x + rotation.y * tilt.y + rotation.z * tilt.z + rotation.w * tilt.w)
        if (similarity < 0.9998) Transform.getMutable(entity).rotation = tilt
      }
      if (!fighting && now >= nextPose && distanceXZ(position, ARENA.center) > 1) {
        nextPose = now + BATTLE.tasteDelaySeconds
        emote(expression % 2 ? 'wave' : 'handsair')
      }
    },
  }
}
