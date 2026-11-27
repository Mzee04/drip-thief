export const BASE = 'urn:decentraland:off-chain:base-avatars:'
export const FACE = ['eyes_00', 'eyebrows_00', 'mouth_00'].map((name) => BASE + name)

export const BOSS = {
  entityName: 'Stylist',
  id: 'stylist-0001',
  name: 'THE STYLIST',
  baseLook: [...FACE, ...['blue_tshirt', 'brown_pants', 'classic_shoes'].map((name) => BASE + name)],
}

export const PROOF = {
  visibilityWaitSeconds: 5,
  categoryWaitSeconds: 3,
  categoryEndpoint: 'https://peer.decentraland.org/content/entities/active',
  swapsToCheck: 4,
  maxStolenItems: 6,
  virtualWidth: 1920,
  virtualHeight: 1080,
}

export const CATEGORY_ORDER = [
  ['skin'],
  ['hat', 'helmet', 'top_head'],
  ['upper_body'],
  ['feet'],
  ['lower_body'],
  ['eyewear', 'earring', 'tiara', 'mask'],
]
export const PROTECTED_CATEGORIES = new Set(['hair', 'eyes', 'eyebrows', 'mouth'])
export const PROTECTED_URN = /hair|eyes_|eyebrows_|mouth_/i
