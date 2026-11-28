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
  tagsPerPhase: 8,
  tagsPerCharge: 4,
  phases: 3,
  scorePerTag: 100,
  scorePerRecovery: 25,
  scorePerSecondRemaining: 2,
  rankSSeconds: 200,
  rankASeconds: 240,
}

export const ARENA = {
  startTag: 'catwalk-start',
  rackTag: 'crash-rack',
  tutorialTag: 'catwalk-tutorial',
  entranceTag: 'catwalk-entrance',
  interactionDistance: 6,
  center: { x: 16, y: 0.12, z: 16 },
  spawn: { x: 16, y: 0.15, z: 4 },
  fightSpawn: { x: 16, y: 0.15, z: 10 },
  safeMin: 3.4,
  safeMax: 28.6,
}

export const FX = {
  updateSeconds: 1 / 20,
  crownHeight: 6.17,
  trailSeconds: 0.62,
  pulseSeconds: 0.62,
  pulseSegments: 12,
  celebrationSeconds: 2.5,
  confettiCount: 18,
}

export const PALETTE = {
  obsidian: '#100B19',
  pink: '#FF2D95',
  violet: '#8B5CF6',
  cyan: '#00E5FF',
  gold: '#FFD166',
  white: '#F5F0FF',
  orange: '#FF8C42',
  teal: '#23C9B7',
  danger: '#ED395B',
}

export const BATTLE = {
  warningSeconds: 1.2,
  activeSeconds: 0.3,
  recoverySeconds: 2.1,
  betweenAttacks: [10.8, 10.25, 9.7],
  chargeStunSeconds: 4.4,
  counterSeconds: 3.2,
  freezeSeconds: 1.5,
  countdownSeconds: 2.5,
  firstAttackDelay: 1.15,
  lowHealthWarningBonus: 0.22,
  maxHealthForAssist: 3,
  phaseWarningDecrease: 0.12,
  minWarningSeconds: 0.85,
  sweepRadius: 9,
  sweepBand: 0.55,
  jumpClearHeight: 0.60,
  chargeHalfWidth: 1.45,
  chargeKnockback: 11,
  photoRadius: 1.75,
  photoOffset: 4.3,
  tagRadius: 2.35,
  tagReach: 17,
  tagHeight: 2.65,
  castSegments: 24,
  motionSeconds: 0.8,
  tasteDelaySeconds: 6,
  crashTilt: 16,
  dizzyCount: 8,
  dizzyRadius: 0.88,
  dizzyHeight: 5.75,
  introCardSeconds: 2.15,
  firstUseCardSeconds: 2,
  introPanSeconds: 2.4,
  victoryOrbitSeconds: 3,
}
