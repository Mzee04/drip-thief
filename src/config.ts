export const BASE = 'urn:decentraland:off-chain:base-avatars:'
export const FACE = ['eyes_00', 'eyebrows_00', 'mouth_00'].map((name) => BASE + name)

export const BOSS = {
  tag: 'drip-thief-stylist',
  id: 'stylist-0001',
  name: 'THE STYLIST',
  baseClothes: [
    { urn: BASE + 'blue_tshirt', category: 'upper_body' },
    { urn: BASE + 'trash_jean', category: 'lower_body' },
    { urn: BASE + 'classic_shoes', category: 'feet' },
  ],
}

export const PROOF = {
  visibilityWaitSeconds: 5,
  categoryEndpoint: 'https://peer.decentraland.org/content/entities/active',
  catalogTimeoutMs: 3000,
  catalogCacheLimit: 256,
  catalogCacheMs: 300_000,
  connectionPollSeconds: 2,
  hitCooldownSeconds: 1.5,
  matchSeconds: 300,
  practiceSlots: 4,
  maxStolenItems: 6,
  virtualWidth: 1920,
  virtualHeight: 1080,
}

export const CATEGORY_ORDER = [
  'hat', 'helmet', 'top_head', 'upper_body', 'feet', 'lower_body', 'earring', 'tiara', 'hands_wear',
] as const

export const DEBUG = false

export const GAME = {
  tagsPerPhase: 4,
  phases: 3,
  scorePerTag: 100,
  scorePerRecovery: 25,
  scorePerSecondRemaining: 2,
  rankSSeconds: 150,
  rankASeconds: 210,
}

export const ARENA = {
  startTag: 'catwalk-start',
  rackTag: 'crash-rack',
  interactionDistance: 6,
}
