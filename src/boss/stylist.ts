import { AvatarShape, engine, type Entity } from '@dcl/sdk/ecs'
import { bossWearables, type Appearance } from '../avatar/outfit'
import { BOSS } from '../config'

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
