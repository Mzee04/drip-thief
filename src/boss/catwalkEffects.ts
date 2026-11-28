import { Material, TextShape, Transform, VisibilityComponent, engine } from '@dcl/sdk/ecs'
import { Quaternion, Vector3 } from '@dcl/sdk/math'
import { ARENA, FX, PALETTE } from '../config'
import { mix, type Position } from '../systems/collisions'
import { effectMesh, glow, placeRing, setVisible } from './abilities'

export function createCatwalkEffects() {
  const crown = Array.from({ length: 6 }, () => effectMesh('box', PALETTE.gold))
  const aura = Array.from({ length: 12 }, () => effectMesh('box', PALETTE.pink))
  const trail = Array.from({ length: 6 }, () => effectMesh('box', PALETTE.pink))
  const vestiges = Array.from({ length: 6 }, () => effectMesh('box', PALETTE.cyan))
  const pulse = Array.from({ length: FX.pulseSegments }, () => effectMesh('box', PALETTE.cyan))
  const confetti = Array.from({ length: FX.confettiCount }, (_, i) =>
    effectMesh('box', i % 3 === 0 ? PALETTE.white : PALETTE.gold))
  const foreground = [...new Set([
    ...engine.getEntitiesByTag(ARENA.tutorialTag), ...engine.getEntitiesByTag(ARENA.entranceTag),
  ])].map((entity) => ({ entity, text: TextShape.getOrNull(entity) }))
  let foregroundHidden = false
  let nextAnimation = 0
  let phase = 1
  let transfer: { from: Position; to: Position; at: number } | undefined
  let reclaim: { position: Position; at: number } | undefined
  let victory: { position: Position; at: number } | undefined

  function hide(elements: readonly (typeof aura)[number][]) {
    elements.forEach((entity) => setVisible(entity, false))
  }

  return {
    theft(player: Position, boss: Position, at: number) {
      transfer = { from: { ...player, y: player.y + 1.05 }, to: { ...boss, y: boss.y + 2.65 }, at }
    },
    recovery(player: Position, at: number) { reclaim = { position: { ...player }, at } },
    celebrate(player: Position, at: number) { victory = { position: { ...player }, at } },
    reset() {
      transfer = reclaim = victory = undefined
      hide(trail)
      hide(pulse)
      hide(confetti)
    },
    tick(now: number, boss: Position, stage: number, fighting: boolean, showingVictory: boolean,
      stolen: number, counter: boolean, reduced: boolean) {
      const hideForeground = fighting || showingVictory
      if (foregroundHidden !== hideForeground) {
        foregroundHidden = hideForeground
        for (const { entity, text } of foreground) {
          if (text) {
            if (hideForeground) TextShape.deleteFrom(entity)
            else TextShape.createOrReplace(entity, text)
          } else VisibilityComponent.createOrReplace(entity, { visible: !hideForeground })
        }
      }
      if (now < nextAnimation) return
      nextAnimation = now + FX.updateSeconds
      const nextPhase = fighting ? stage : 1
      if (phase !== nextPhase) {
        phase = nextPhase
        aura.forEach((entity, index) => Material.setPbrMaterial(entity,
          glow(phase === 1 ? PALETTE.pink : phase === 2 ? PALETTE.violet : index % 2 ? PALETTE.gold : PALETTE.danger)))
      }
      for (const [index, entity] of crown.entries()) {
        const angle = index / crown.length * Math.PI * 2 + (reduced ? 0 : now * 0.63)
        const pose = Transform.getMutable(entity)
        pose.position = {
          x: boss.x + Math.cos(angle) * 0.49, z: boss.z + Math.sin(angle) * 0.49,
          y: boss.y + FX.crownHeight + (reduced ? 0 : Math.sin(now * 2.6) * 0.10),
        }
        pose.scale = Vector3.create(0.16, index % 2 ? 0.31 : 0.50, 0.15)
        pose.rotation = Quaternion.fromEulerDegrees(0, -angle * 180 / Math.PI, index % 2 ? 14 : -14)
        setVisible(entity, true)
      }
      if (!reduced) {
        placeRing(aura, boss, 1.5 + Math.sin(now * 1.8) * 0.13, boss.y + 0.075, 0.08)
      } else hide(aura)

      for (const [index, entity] of vestiges.entries()) {
        if (!fighting || counter || index >= stolen) {
          setVisible(entity, false)
          continue
        }
        const angle = index * Math.PI * 2 / vestiges.length + (reduced ? 0 : now * 0.7)
        const pose = Transform.getMutable(entity)
        pose.position = { x: boss.x + Math.cos(angle) * 1.72, y: boss.y + 1.8, z: boss.z + Math.sin(angle) * 1.72 }
        pose.scale = Vector3.create(0.23, 0.33, 0.095)
        pose.rotation = Quaternion.fromEulerDegrees(0, -angle * 180 / Math.PI, 19)
        setVisible(entity, true)
      }

      if (transfer && !reduced && now - transfer.at < FX.trailSeconds) {
        const progress = (now - transfer.at) / FX.trailSeconds
        for (const [i, entity] of trail.entries()) {
          const offset = Math.max(0, progress - i * 0.062)
          const point = mix(transfer.from, transfer.to, offset)
          const pose = Transform.getMutable(entity)
          pose.position = { ...point, y: point.y + Math.sin(offset * Math.PI) * 1.3 }
          const size = 0.17 - i * 0.018
          pose.scale = Vector3.create(size, size, size * 2)
          setVisible(entity, true)
        }
      } else if (transfer) {
        hide(trail)
        transfer = undefined
      }
      if (reclaim && !reduced && now - reclaim.at < FX.pulseSeconds) {
        const progress = (now - reclaim.at) / FX.pulseSeconds
        placeRing(pulse, reclaim.position, 0.45 + progress * 2.3, ARENA.center.y + 0.08, 0.12)
      } else if (reclaim) {
        hide(pulse)
        reclaim = undefined
      }
      if (victory && !reduced && now - victory.at < FX.celebrationSeconds) {
        const t = (now - victory.at) / FX.celebrationSeconds
        for (const [i, entity] of confetti.entries()) {
          const angle = i * Math.PI * 2 / confetti.length
          const radius = (1 + t * 3) * (0.49 + (i % 4) * 0.20)
          const clip = (value: number) => Math.max(0.35, Math.min(31.65, value))
          const pose = Transform.getMutable(entity)
          pose.position = {
            x: clip(victory.position.x + Math.cos(angle) * radius),
            y: victory.position.y + Math.max(0.24, 2.2 + Math.sin(t * Math.PI) * (1 + i % 3) - t * 2.2),
            z: clip(victory.position.z + Math.sin(angle) * radius),
          }
          pose.rotation = Quaternion.fromEulerDegrees(now * 117 + i * 13, i * 47, now * 60)
          pose.scale = Vector3.create(0.16, 0.032, 0.27)
          setVisible(entity, true)
        }
      } else if (victory) {
        hide(confetti)
        victory = undefined
      }
    },
  }
}
