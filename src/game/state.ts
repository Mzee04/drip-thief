export type GameState = 'LOADING' | 'READY' | 'FIGHTING' | 'VICTORY' | 'DEFEAT' | 'RESTORING'
export type Outcome = 'VICTORY' | 'DEFEAT'

const transitions: Record<GameState, readonly GameState[]> = {
  LOADING: ['READY', 'FIGHTING', 'RESTORING'],
  READY: ['LOADING', 'RESTORING'],
  FIGHTING: ['VICTORY', 'DEFEAT', 'RESTORING'],
  VICTORY: ['RESTORING'],
  DEFEAT: ['RESTORING'],
  RESTORING: ['READY'],
}

export function createGameState() {
  let current: GameState = 'LOADING'
  return {
    get current() { return current },
    enter(next: GameState) {
      if (!transitions[current].includes(next)) throw new Error('Invalid game transition ' + current + ' → ' + next)
      current = next
    },
  }
}
