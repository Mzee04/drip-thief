import {
  Billboard, ColliderLayer, MeshCollider, PointerEvents, TextShape, Transform, engine, pointerEventsSystem, type Entity,
} from '@dcl/sdk/ecs'
import { Color3, Color4, Vector3 } from '@dcl/sdk/math'
import type { OutfitItem } from '../avatar/outfit'
import { effectMesh, setVisible } from '../boss/abilities'
import { ARENA, BATTLE, FX, GAME, PALETTE } from '../config'
import { KEY_MAP } from '../systems/input'
import type { Position } from '../systems/collisions'

export type PriceTag = { slot: number; item?: OutfitItem }

export function createPriceTags(onGrab: (tag: PriceTag) => void) {
  const entries = Array.from({ length: GAME.tagsPerCharge }, () => {
    const entity = effectMesh('box', PALETTE.cyan)
    const label = engine.addEntity()
    Transform.create(label)
    Billboard.create(label)
    return { entity, label, baseY: 0 }
  })
  const active = new Set<number>()
  const links = new Map<number, OutfitItem>()
  let nextAnimation = 0

  function hidePart(entity: Entity, label: Entity) {
    setVisible(entity, false)
    TextShape.deleteFrom(label)
    pointerEventsSystem.removeOnPointerDown(entity)
    // The SDK keeps the empty component after removing its last handler.
    PointerEvents.deleteFrom(entity)
    MeshCollider.deleteFrom(entity)
  }
  function hide() {
    for (const slot of active) {
      const { entity, label } = entries[slot]
      hidePart(entity, label)
    }
    active.clear()
    links.clear()
  }
  return {
    get available() { return active.size },
    hide,
    grabNearest(player: Position) {
      let nearest: number | undefined
      let range = BATTLE.tagReach ** 2
      for (const slot of active) {
        const position = Transform.get(entries[slot].entity).position
        const distance = (position.x - player.x) ** 2 + (position.z - player.z) ** 2
        if (distance <= range) {
          nearest = slot
          range = distance
        }
      }
      if (nearest !== undefined) onGrab({ slot: nearest, item: links.get(nearest) })
    },
    consume(slot: number) {
      if (!active.delete(slot)) return false
      links.delete(slot)
      const { entity, label } = entries[slot]
      hidePart(entity, label)
      return true
    },
    show(origin: Position, player: Position, count: number, stolen: readonly OutfitItem[]) {
      hide()
      const facing = Math.atan2(player.x - origin.x, player.z - origin.z)
      for (let i = 0; i < count && i < entries.length; i++) {
        const { entity, label } = entries[i]
        const angle = facing + (i - (count - 1) / 2) * 0.58
        const clamp = (value: number) => Math.max(ARENA.safeMin, Math.min(ARENA.safeMax, value))
        const location = Vector3.create(
          clamp(origin.x + Math.sin(angle) * BATTLE.tagRadius),
          origin.y + BATTLE.tagHeight + (i % 2) * 0.44,
          clamp(origin.z + Math.cos(angle) * BATTLE.tagRadius),
        )
        entries[i].baseY = location.y
        const transform = Transform.getMutable(entity)
        transform.position = location
        transform.scale = Vector3.create(0.79, 0.62, 0.50)
        Transform.getMutable(label).position = { ...location, y: location.y + 0.42 }
        const item = stolen[stolen.length - 1 - i]
        TextShape.createOrReplace(label, {
          text: item ? item.name.toUpperCase() : 'PRICE TAG',
          fontSize: 1.45, textColor: Color4.fromHexString(PALETTE.white + 'FF'),
          outlineWidth: 0.12, outlineColor: Color3.fromHexString(PALETTE.obsidian),
        })
        MeshCollider.setBox(entity, ColliderLayer.CL_POINTER)
        pointerEventsSystem.onPointerDown({
          entity,
          opts: {
            button: KEY_MAP.priceTag, hoverText: 'GRAB TAG', showFeedback: true, maxDistance: BATTLE.tagReach,
          },
        }, () => {
          if (active.has(i)) onGrab({ slot: i, item: links.get(i) })
        })
        setVisible(entity, true)
        active.add(i)
        if (item) links.set(i, item)
      }
    },
    tick(now: number, reduced: boolean) {
      if (reduced || !active.size || now < nextAnimation) return
      nextAnimation = now + FX.updateSeconds
      for (const slot of active) {
        const { entity, label, baseY } = entries[slot]
        const y = baseY + Math.sin(now * 4.4 + slot) * 0.14
        Transform.getMutable(entity).position.y = y
        Transform.getMutable(label).position.y = y + 0.42
      }
    },
  }
}
