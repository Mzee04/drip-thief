import { GAME } from '../config'

export const TOTAL_TAGS = GAME.tagsPerPhase * GAME.phases

export function getPhase(tagsRemaining: number) {
  return Math.min(GAME.phases, 1 + Math.floor((TOTAL_TAGS - tagsRemaining) / GAME.tagsPerPhase))
}

export function outfitIsEmpty(size: number, stolen: number) {
  return size > 0 && stolen >= size
}
