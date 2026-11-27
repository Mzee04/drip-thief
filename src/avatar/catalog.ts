import { BASE, PROOF } from '../config'

type CatalogItem = { category: string; name: string; bodies: readonly string[] }
type Catalog = ReadonlyMap<string, CatalogItem>
type Transport = (url: string, init: {
  method: string
  headers: Record<string, string>
  body: string
  timeout: number
}) => Promise<{ ok: boolean; json(): Promise<unknown> }>

const BOTH_BODIES = [BASE + 'basemale', BASE + 'basefemale']
// This small allowlist was verified against the official catalog on 28 November 2026.
const VERIFIED_BASE = new Map<string, CatalogItem>([
  [BASE + 'sport_jacket', { category: 'upper_body', name: 'Sport jacket', bodies: BOTH_BODIES }],
  [BASE + 'sport_colored_shoes', { category: 'feet', name: 'Sport sneakers', bodies: BOTH_BODIES }],
  [BASE + 'grey_joggers', { category: 'lower_body', name: 'Grey joggers', bodies: BOTH_BODIES }],
  [BASE + 'punk_piercing', { category: 'earring', name: 'Punk piercing', bodies: BOTH_BODIES }],
  [BASE + 'blue_tshirt', { category: 'upper_body', name: 'Blue T-shirt', bodies: BOTH_BODIES }],
  [BASE + 'classic_shoes', { category: 'feet', name: 'Classic shoes', bodies: BOTH_BODIES }],
  [BASE + 'trash_jean', { category: 'lower_body', name: 'Jeans', bodies: BOTH_BODIES }],
])

function record(value: unknown): Record<string, unknown> | undefined {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : undefined
}

export function parseCatalog(payload: unknown, requested: ReadonlySet<string>): Catalog {
  if (!Array.isArray(payload)) throw new Error('Unexpected wearable catalog response')
  const result = new Map<string, CatalogItem>()
  for (const entry of payload) {
    const item = record(entry)
    const metadata = record(item?.metadata)
    const data = record(metadata?.data)
    const category = data?.category
    if (typeof category !== 'string' || !Array.isArray(item?.pointers) || !Array.isArray(data?.representations)) continue
    const bodies = new Set<string>()
    for (const representation of data.representations) {
      const shapes = record(representation)?.bodyShapes
      if (!Array.isArray(shapes)) continue
      for (const shape of shapes) if (typeof shape === 'string') bodies.add(shape.toLowerCase())
    }
    if (!bodies.size) continue
    for (const urn of item.pointers) {
      if (typeof urn !== 'string') continue
      const pointer = urn.toLowerCase()
      if (!requested.has(pointer)) continue
      result.set(pointer, {
        category,
        name: typeof metadata?.name === 'string' ? metadata.name.trim() : '',
        bodies: [...bodies],
      })
    }
  }
  return result
}

export function createCatalog(transport: Transport, timeoutMs = PROOF.catalogTimeoutMs) {
  const cache = new Map<string, { item: CatalogItem; expires: number }>()
  return async (urns: readonly string[], isCurrent: () => boolean): Promise<Catalog> => {
    const now = Date.now()
    const resolved = new Map<string, CatalogItem>()
    const pending = new Set<string>()
    for (const urn of new Set(urns.map((value) => value.toLowerCase()))) {
      const cached = cache.get(urn)
      const known = cached && cached.expires > now ? cached.item : VERIFIED_BASE.get(urn)
      if (known) resolved.set(urn, known)
      if (!cached || cached.expires <= now) pending.add(urn)
    }
    if (!pending.size || !isCurrent()) return resolved

    let deadline: ReturnType<typeof setTimeout> | undefined
    try {
      // SDK7 fetch has a native request timeout. The deadline also bounds JSON parsing.
      const response = transport(PROOF.categoryEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pointers: [...pending] }),
        timeout: timeoutMs,
      }).then((value) => {
        if (!value.ok) throw new Error('Wearable catalog unavailable')
        return value.json()
      })
      const expired = new Promise<never>((_, reject) => {
        deadline = setTimeout(() => reject(new Error('Wearable catalog timed out')), timeoutMs)
      })
      const items = parseCatalog(await Promise.race([response, expired]), pending)
      if (!isCurrent()) return new Map()
      for (const [urn, item] of items) {
        resolved.set(urn, item)
        cache.delete(urn)
        cache.set(urn, { item, expires: Date.now() + PROOF.catalogCacheMs })
      }
      for (const urn of cache.keys()) {
        if (cache.size <= PROOF.catalogCacheLimit) break
        cache.delete(urn)
      }
    } catch {
      // Unknown URNs remain unresolved. The verified base subset can still be played.
    } finally {
      if (deadline !== undefined) clearTimeout(deadline)
    }
    return isCurrent() ? resolved : new Map()
  }
}
