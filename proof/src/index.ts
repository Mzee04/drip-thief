import {
  AvatarBase,
  AvatarEquippedData,
  AvatarShape,
  engine,
  InputAction,
  inputSystem,
  PointerEventType,
  Transform,
} from '@dcl/sdk/ecs'
import { BOSS, CATEGORY_ORDER, FACE, PROOF, PROTECTED_CATEGORIES, PROTECTED_URN } from './config'
import { type OutfitRow, setupUi } from './ui'

type CatalogEntry = { pointers: string[]; metadata?: { data?: { category?: string } } }
type AvatarProfile = NonNullable<ReturnType<typeof AvatarBase.getOrNull>>

async function fetchCategories(urns: string[]) {
  const response = await fetch(PROOF.categoryEndpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ pointers: urns }),
  })
  if (!response.ok) throw new Error(`Content server returned ${response.status}`)

  const entries = (await response.json()) as CatalogEntry[]
  const categories = new Map<string, string>()
  for (const entry of entries) {
    const category = entry.metadata?.data?.category
    if (!category) continue
    for (const pointer of entry.pointers) categories.set(pointer.toLowerCase(), category)
  }
  return categories
}

function categoryPriority(category: string | undefined) {
  const index = CATEGORY_ORDER.findIndex((group) => category && group.includes(category))
  return index === -1 ? CATEGORY_ORDER.length : index
}

export function main() {
  const bossEntity = engine.getEntityOrNullByName(BOSS.entityName)
  if (bossEntity === null) throw new Error('Proof scene is missing THE STYLIST')
  const boss = bossEntity

  const player = engine.PlayerEntity
  let elapsed = 0
  let visibilityStartedAt: number | undefined
  let categoriesStartedAt: number | undefined
  let categories: Map<string, string> | undefined
  let categoryRequestFinished = false
  let currentOutfit: string[] = []
  let stealableItems: string[] = []
  let stolenItems: string[] = []
  let stripped = false
  let overridden = false
  let originalOutfit: string[] = []
  let profile: AvatarProfile | undefined

  const ui = {
    status: 'Waiting for avatar profile…',
    action: '',
    rows: [] as OutfitRow[],
  }
  setupUi(ui)

  function writePlayerOutfit(base: AvatarProfile) {
    AvatarShape.createOrReplace(player, {
      id: '',
      emotes: [],
      wearables: currentOutfit.length ? currentOutfit : FACE,
      bodyShape: base.bodyShapeUrn,
      skinColor: base.skinColor,
      hairColor: base.hairColor,
      eyeColor: base.eyesColor,
    })
    overridden = true
  }

  function writeBossOutfit(bodyShape: string) {
    AvatarShape.createOrReplace(boss, {
      id: BOSS.id,
      name: BOSS.name,
      bodyShape,
      wearables: [...BOSS.baseLook, ...stolenItems],
      emotes: [],
    })
  }

  function report(action: string) {
    ui.action = action
    for (const row of ui.rows) {
      row.state = stolenItems.includes(row.urn) ? 'STOLEN' : stripped ? 'STRIPPED' : ''
    }
    console.log(`[DRIP THIEF proof] ${action}`)
  }

  engine.addSystem((dt) => {
    elapsed += dt
    if (!profile) {
      if (!Transform.has(player)) return
      const base = AvatarBase.getOrNull(player)
      const equipped = AvatarEquippedData.getOrNull(player)
      if (!base?.bodyShapeUrn || !equipped) return

      visibilityStartedAt ??= elapsed
      const urns = [...new Set(equipped.wearableUrns)]
      const flags = new Map(equipped.wearables.map(({ urn, visible }) => [urn, visible]))
      ui.rows = urns.map((urn) => ({ urn, visible: flags.get(urn), state: '' }))

      if (urns.length && categoriesStartedAt === undefined) {
        categoriesStartedAt = elapsed
        const deadline = categoriesStartedAt + PROOF.categoryWaitSeconds
        void fetchCategories(urns)
          .then((result) => {
            if (elapsed <= deadline) categories = result
          })
          .catch(() => { console.log('[DRIP THIEF proof] Catalog unavailable. Using profile order.') })
          .finally(() => { categoryRequestFinished = true })
      }

      const visibilityPending = urns.length === 0 || ui.rows.some(({ visible }) => visible === undefined)
      const visibilityTimedOut = elapsed - visibilityStartedAt >= PROOF.visibilityWaitSeconds
      const categoriesPending = !categoryRequestFinished && categoriesStartedAt !== undefined
        && elapsed - categoriesStartedAt < PROOF.categoryWaitSeconds
      if ((visibilityPending && !visibilityTimedOut) || categoriesPending) {
        ui.status = 'Reading wearable visibility and categories…'
        return
      }

      const visibilityFallback = visibilityPending && visibilityTimedOut
      const candidates = ui.rows.flatMap(({ urn, visible }) => {
        const category = categories?.get(urn.toLowerCase())
        if (visible !== true && !visibilityFallback) return []
        if (category ? PROTECTED_CATEGORIES.has(category) : PROTECTED_URN.test(urn)) return []
        return [{ urn, category }]
      })
      candidates.sort((a, b) => categoryPriority(a.category) - categoryPriority(b.category))
      stealableItems = candidates.slice(0, PROOF.maxStolenItems).map(({ urn }) => urn)

      profile = base
      originalOutfit = urns
      currentOutfit = [...originalOutfit]
      writeBossOutfit(profile.bodyShapeUrn)
      const visibilityNote = visibilityFallback ? ' · Visibility fallback active' : ''
      ui.status = `${stealableItems.length} stealable items${visibilityNote}`
      if (stealableItems.length < PROOF.swapsToCheck) {
        ui.action = `Equip at least ${PROOF.swapsToCheck} stealable items and reload for the full test.`
      }
      console.log(`[DRIP THIEF proof] Ready. ${profile.bodyShapeUrn}. ${ui.status}`)
    }

    if (inputSystem.isTriggered(InputAction.IA_SECONDARY, PointerEventType.PET_DOWN)) {
      if (overridden) AvatarShape.deleteFrom(player)
      if (stolenItems.length) {
        stolenItems = []
        writeBossOutfit(profile.bodyShapeUrn)
      }
      currentOutfit = [...originalOutfit]
      overridden = false
      stripped = false
      report('Restored profile outfit and reset THE STYLIST.')
    } else if (inputSystem.isTriggered(InputAction.IA_ACTION_3, PointerEventType.PET_DOWN)) {
      if (stripped) return
      currentOutfit = [...FACE]
      writePlayerOutfit(profile)
      stripped = true
      report('Face set only. The outfit override is still active.')
    } else if (inputSystem.isTriggered(InputAction.IA_PRIMARY, PointerEventType.PET_DOWN)) {
      const urn = stealableItems.find((item) => currentOutfit.includes(item))
      if (!urn || stripped) {
        report('No stealable items remain. Press F to reset.')
        return
      }
      currentOutfit = currentOutfit.filter((item) => item !== urn)
      stolenItems.push(urn)
      writePlayerOutfit(profile)
      writeBossOutfit(profile.bodyShapeUrn)
      report(`Stolen ${stolenItems.length} · ${urn}`)
    }
  })
}
