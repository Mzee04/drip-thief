import { AudioSource, Transform, engine } from '@dcl/sdk/ecs'
import { Quaternion, Vector3 } from '@dcl/sdk/math'
import { ARENA, BATTLE, PALETTE } from '../config'
import type { AttackPlan, AttackStage } from '../game/combat'
import { distanceXZ, mix } from '../systems/collisions'
import { effectMesh, placeRing, setVisible } from './abilities'

export const attackText = {
  sweep: { title: 'SCISSOR SWEEP', hint: 'JUMP OVER THE RING OR GET OUTSIDE IT', order: 1, color: PALETTE.white },
  charge: { title: 'RUNWAY CHARGE', hint: 'MOVE OUT OF THE MARKED LANE', order: 2, color: PALETTE.orange },
  photo: { title: 'FLASH PHOTO', hint: 'FIND AN UNMARKED SPOT', order: 3, color: PALETTE.teal },
} as const

export function createCues() {
  const warning = engine.addEntity()
  const reaction = engine.addEntity()
  for (const entity of [warning, reaction]) {
    Transform.create(entity)
    AudioSource.create(entity, { audioClipUrl: 'assets/sounds/sweep.wav', volume: 0.53, global: true })
  }
  return {
    play(cue: keyof typeof attackText | 'theft' | 'recovery' | 'victory') {
      AudioSource.playSound(cue in attackText ? warning : reaction, 'assets/sounds/' + cue + '.wav')
    },
    stop() {
      AudioSource.stopSound(warning)
      AudioSource.stopSound(reaction)
    },
  }
}

export function createAttackView() {
  const sweep = Array.from({ length: BATTLE.castSegments }, () => effectMesh('box', PALETTE.white))
  const scissors = Array.from({ length: 2 }, () => effectMesh('box', PALETTE.white))
  const lane = Array.from({ length: 2 }, () => effectMesh('box', PALETTE.orange))
  const chevrons = Array.from({ length: 6 }, () => effectMesh('box', PALETTE.danger))
  const zones = Array.from({ length: 3 }, () => ({
    disk: effectMesh('disk', '#145D62'),
    cross: [effectMesh('box', PALETTE.teal), effectMesh('box', PALETTE.teal)],
  }))

  function hide() {
    for (const entity of [...sweep, ...scissors, ...lane, ...chevrons]) setVisible(entity, false)
    for (const { disk, cross } of zones) {
      setVisible(disk, false)
      cross.forEach((entity) => setVisible(entity, false))
    }
  }
  return {
    hide,
    frame(plan: AttackPlan, stage: AttackStage, progress: number, reduced: boolean) {
      if (stage !== 'warning' && stage !== 'active') return
      if (plan.kind !== 'sweep' && (stage !== 'warning' || progress !== 0)) return
      const floor = ARENA.center.y + 0.047
      if (plan.kind === 'sweep') {
        const radius = stage === 'warning' ? BATTLE.sweepRadius : Math.max(0.25, progress * BATTLE.sweepRadius)
        if (stage === 'active' || progress === 0) {
          placeRing(sweep, plan.origin, radius, floor, stage === 'warning' ? 0.11 : 0.31)
        }
        if (stage === 'warning' && !reduced) {
          for (const [index, entity] of scissors.entries()) {
            const pose = Transform.getMutable(entity)
            pose.position = Vector3.create(plan.origin.x, plan.origin.y + 3.15, plan.origin.z - 0.66)
            pose.scale = Vector3.create(0.115, 2.05, 0.11)
            pose.rotation = Quaternion.fromEulerDegrees(0, 0, (index ? -1 : 1) * (40 - progress * 29))
            setVisible(entity, true)
          }
        } else scissors.forEach((entity) => setVisible(entity, false))
      } else if (plan.kind === 'charge') {
        const yaw = Math.atan2(plan.endpoint.x - plan.origin.x, plan.endpoint.z - plan.origin.z)
        const length = distanceXZ(plan.origin, plan.endpoint)
        const center = mix(plan.origin, plan.endpoint, 0.5)
        for (const [index, entity] of lane.entries()) {
          const side = (index === 0 ? -1 : 1) * BATTLE.chargeHalfWidth
          const pose = Transform.getMutable(entity)
          pose.position = Vector3.create(center.x + Math.cos(yaw) * side, floor, center.z - Math.sin(yaw) * side)
          pose.scale = Vector3.create(0.15, 0.056, length)
          pose.rotation = Quaternion.fromEulerDegrees(0, yaw * 180 / Math.PI, 0)
          setVisible(entity, true)
        }
        for (const [index, entity] of chevrons.entries()) {
          const position = mix(plan.origin, plan.endpoint, (index + 1) / (chevrons.length + 1))
          const pose = Transform.getMutable(entity)
          pose.position = { ...position, y: floor + 0.02 }
          pose.scale = Vector3.create(0.15, 0.05, 1.8)
          pose.rotation = Quaternion.fromEulerDegrees(0, yaw * 180 / Math.PI + 45, 0)
          setVisible(entity, true)
        }
      } else {
        for (const [index, { disk, cross }] of zones.entries()) {
          const position = plan.zones[index]
          const pose = Transform.getMutable(disk)
          pose.position = { ...position, y: floor }
          pose.scale = Vector3.create(BATTLE.photoRadius * 2, 0.045, BATTLE.photoRadius * 2)
          setVisible(disk, true)
          for (const [bar, entity] of cross.entries()) {
            const stripe = Transform.getMutable(entity)
            stripe.position = { ...position, y: floor + 0.035 }
            stripe.scale = Vector3.create(0.16, 0.025, BATTLE.photoRadius * 1.55)
            stripe.rotation = Quaternion.fromEulerDegrees(0, 45 + 90 * bar, 0)
            setVisible(entity, true)
          }
        }
      }
    },
  }
}
