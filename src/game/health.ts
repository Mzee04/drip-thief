import { GAME } from '../config'
import type { Outcome } from './state'

export const TOTAL_TAGS = GAME.tagsPerPhase * GAME.phases

export function getPhase(tagsRemaining: number) {
  return Math.min(GAME.phases, 1 + Math.floor((TOTAL_TAGS - tagsRemaining) / GAME.tagsPerPhase))
}

export function outfitIsEmpty(size: number, stolen: number) {
  return size > 0 && stolen >= size
}

export function getRoundOutcome(tagsRemaining: number, seconds: number, outfitSize: number, stolen: number): Outcome | undefined {
  if (seconds <= 0 || outfitIsEmpty(outfitSize, stolen)) return 'DEFEAT'
  if (tagsRemaining <= 0) return 'VICTORY'
}
