import { AvatarBase, AvatarEquippedData, PlayerIdentityData, Transform, engine } from '@dcl/sdk/ecs'
import type { Appearance, OutfitSnapshot } from './outfit'

export function readLocalProfile(): OutfitSnapshot | undefined {
  const player = engine.PlayerEntity
  if (!Transform.has(player)) return
  const identity = PlayerIdentityData.getOrNull(player)
  const base = AvatarBase.getOrNull(player)
  const equipped = AvatarEquippedData.getOrNull(player)
  if (!identity?.address || !base?.bodyShapeUrn || !equipped) return

  const appearance: Appearance = {
    bodyShape: base.bodyShapeUrn,
    skinColor: base.skinColor && { ...base.skinColor },
    hairColor: base.hairColor && { ...base.hairColor },
    eyeColor: base.eyesColor && { ...base.eyesColor },
  }
  const visibility = new Map(equipped.wearables.map(({ urn, visible }) => [urn.toLowerCase(), visible]))
  const unique = new Map(equipped.wearableUrns.map((urn) => [urn.toLowerCase(), urn]))
  return {
    playerId: identity.address,
    appearance,
    wearables: [...unique].map(([key, urn]) => ({ urn, visible: visibility.get(key) })),
  }
}
