import { BOSS, CATEGORY_ORDER, FACE, PROOF } from '../config'

type Color = { r: number; g: number; b: number }
type Category = typeof CATEGORY_ORDER[number]
export type Appearance = {
  bodyShape: string
  skinColor?: Color
  hairColor?: Color
  eyeColor?: Color
}
export type OutfitSnapshot = {
  playerId: string
  appearance: Appearance
  wearables: readonly { urn: string; visible: boolean | undefined }[]
}
export type OutfitItem = {
  id: string
  name: string
  category: Category
  urn?: string
}
type Catalog = ReadonlyMap<string, { category: string; name: string; bodies: readonly string[] }>
type MatchOutfit = {
  snapshot: OutfitSnapshot
  items: readonly OutfitItem[]
  stolen: readonly OutfitItem[]
  practice: boolean
}
type OutfitIO = {
  writePlayer(appearance: Appearance, wearables: string[]): void
  clearPlayer(): void
  writeBoss(appearance: Appearance, wearables: string[]): void
  resetBoss(): void
}

const categoryRank = new Map<string, number>(CATEGORY_ORDER.map((category, index) => [category, index]))
const catalogUrn = /^urn:decentraland:(off-chain:base-avatars:|(ethereum|matic|polygon|base|arbitrum|optimism|avalanche|bsc):collections-v[123]:)[a-z0-9_:-]+$/i
const protectedUrn = /(?:^|[:_-])(?:skin|hair|eyes|eyebrows|mouth|face|facial)(?:[:_-]|$)/i

export function eligibleWearables(snapshot: OutfitSnapshot, catalog: Catalog): OutfitItem[] {
  const items = new Map<string, OutfitItem>()
  const body = snapshot.appearance.bodyShape.toLowerCase()
  for (const { urn, visible } of snapshot.wearables) {
    if (visible !== true || !catalogUrn.test(urn) || protectedUrn.test(urn)) continue
    const id = urn.toLowerCase()
    const entry = catalog.get(id)
    if (!entry || !categoryRank.has(entry.category) || !entry.bodies.includes(body) || items.has(id)) continue
    const category = entry.category as Category
    const name = (entry.name || category).replace(/_/g, ' ').replace(/^\S/, (letter) => letter.toUpperCase())
    items.set(id, { id, name, category, urn })
  }
  return [...items.values()]
    .sort((a, b) => categoryRank.get(a.category)! - categoryRank.get(b.category)!)
    .slice(0, PROOF.maxStolenItems)
}

export function bossWearables(stolen: readonly OutfitItem[]): string[] {
  const slots = new Map(BOSS.baseClothes.map(({ category, urn }) => [category, urn]))
  for (const item of stolen) if (item.urn) slots.set(item.category, item.urn)
  return [...FACE, ...slots.values()]
}

export function createOutfit(io: OutfitIO) {
  let revision = 0
  let match: MatchOutfit | undefined
  let locked = false
  let playerDirty = false
  let bossDirty = false
  let lastSteal = -Infinity

  function restoreOutfit() {
    revision++
    match = undefined
    lastSteal = -Infinity
    if (playerDirty) {
      io.clearPlayer()
      playerDirty = false
    }
    if (bossDirty) {
      io.resetBoss()
      bossDirty = false
    }
  }

  function writeOutfits(next: MatchOutfit) {
    if (next.practice) return
    const excluded = new Set(next.stolen.map(({ id }) => id))
    const wearables = next.snapshot.wearables.filter(({ urn }) => !excluded.has(urn.toLowerCase())).map(({ urn }) => urn)
    if (excluded.size) {
      playerDirty = true
      io.writePlayer(next.snapshot.appearance, wearables.length ? wearables : [...FACE])
    } else if (playerDirty) {
      io.clearPlayer()
      playerDirty = false
    }
    bossDirty = true
    io.writeBoss(next.snapshot.appearance, bossWearables(next.stolen))
  }

  function transfer(item: OutfitItem, stolen: readonly OutfitItem[]): OutfitItem | undefined {
    if (!match || locked) return
    locked = true
    const next = { ...match, stolen }
    try {
      writeOutfits(next)
      match = next
      return item
    } catch (error) {
      restoreOutfit()
      throw error
    } finally {
      locked = false
    }
  }

  return {
    get match(): MatchOutfit | undefined { return match },
    get overrideCleared(): boolean { return !playerDirty && !bossDirty },
    restoreOutfit,
    async start(snapshot: OutfitSnapshot, lookup: (urns: readonly string[], current: () => boolean) => Promise<Catalog>) {
      if (locked) return
      restoreOutfit()
      const attempt = revision
      const current = () => attempt === revision
      const captured = {
        playerId: snapshot.playerId,
        appearance: {
          bodyShape: snapshot.appearance.bodyShape,
          skinColor: snapshot.appearance.skinColor && { ...snapshot.appearance.skinColor },
          hairColor: snapshot.appearance.hairColor && { ...snapshot.appearance.hairColor },
          eyeColor: snapshot.appearance.eyeColor && { ...snapshot.appearance.eyeColor },
        },
        wearables: snapshot.wearables.map((item) => ({ ...item })),
      }
      const visible = captured.wearables.filter(({ visible }) => visible === true).map(({ urn }) => urn)
      const catalog = await lookup(visible, current)
      if (!current()) return
      const items = eligibleWearables(captured, catalog)
      const practice = items.length === 0
      match = {
        snapshot: captured,
        items: practice
          ? Array.from({ length: PROOF.practiceSlots }, (_, index) => ({
              id: `practice-${index}`, name: `Practice slot ${index + 1}`, category: 'upper_body',
            }))
          : items,
        stolen: [],
        practice,
      }
      return match
    },
    steal(now: number) {
      if (!match || locked || now - lastSteal < PROOF.hitCooldownSeconds) return
      const item = match.items.find(({ id }) => !match?.stolen.some((stolen) => stolen.id === id))
      if (!item) return
      const result = transfer(item, [...match.stolen, item])
      if (result) lastSteal = now
      return result
    },
    returnItem(id: string) {
      if (!match || locked) return
      const item = match.stolen.find((entry) => entry.id === id)
      if (item) return transfer(item, match.stolen.filter((entry) => entry.id !== id))
    },
  }
}
