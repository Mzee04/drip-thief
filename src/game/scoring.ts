import { GAME, PROOF } from '../config'
import type { Outcome } from './state'

export type Result = ReturnType<typeof scoreMatch>

export function scoreMatch(outcome: Outcome, elapsedSeconds: number, tags: number, recovered: number) {
  const elapsed = Math.min(PROOF.matchSeconds, Math.max(0, elapsedSeconds))
  const won = outcome === 'VICTORY'
  const remaining = Math.floor(PROOF.matchSeconds - elapsed)
  const timeBonus = won ? remaining * GAME.scorePerSecondRemaining : 0
  return {
    outcome,
    elapsed,
    points: tags * GAME.scorePerTag + recovered * GAME.scorePerRecovery + timeBonus,
    rank: won ? (elapsed < GAME.rankSSeconds ? 'S' : elapsed < GAME.rankASeconds ? 'A' : 'B') : undefined,
  }
}
