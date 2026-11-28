import { engine, pointerEventsSystem } from '@dcl/sdk/ecs'
import { getExplorerInformation, getRealm } from '~system/Runtime'
import { createCatalog } from '../avatar/catalog'
import { readLocalProfile } from '../avatar/profile'
import { createLocalOutfit, watchLocalRecovery } from '../avatar/recovery'
import { createBossWardrobe, findStylist } from '../boss/stylist'
import { ARENA, DEBUG, PROOF } from '../config'
import { outfitIsEmpty } from '../game/health'
import { scoreMatch } from '../game/scoring'
import { createGameState, type Outcome } from '../game/state'
import { type OutfitRow, setupUi } from '../ui/debug'
import { CLIENT_REQUIRED, SCENE_ONLY } from '../ui/tutorial'
import { KEY_MAP, pressed } from './input'

export function setupGameLoop() {
  const state = createGameState()
  const outfit = createLocalOutfit(createBossWardrobe(findStylist()))
  const getCatalog = createCatalog(fetch)
  let seconds = 0
  let loadStarted: number | undefined
  let matchStarted = 0
  let localId: string | undefined
  let compatible = false
  let debugEnabled = false
  const ui = {
    status: SCENE_ONLY,
    action: '',
    rows: [] as OutfitRow[],
    button: 'START TEST',
    canStart: false,
    showDebug: false,
  }

  function restore(message: string) {
    localId = undefined
    loadStarted = undefined
    if (state.current !== 'RESTORING') state.enter('RESTORING')
    ui.status = message
    ui.action = ''
    ui.rows = []
    try { completeRestore() } catch (error) { console.error('[DRIP THIEF] Restore will retry:', error) }
  }

  function completeRestore() {
    outfit.restoreOutfit()
    if (!outfit.overrideCleared) return
    state.enter('READY')
    ui.button = 'START TEST'
  }

  function finish(outcome: Outcome) {
    state.enter(outcome)
    const result = scoreMatch(outcome, seconds - matchStarted, 0, 0)
    restore('Test ended after ' + Math.floor(result.elapsed) + ' seconds. Your original outfit has been restored.')
  }

  function updateRows() {
    const match = outfit.match
    ui.rows = match?.snapshot.wearables.map(({ urn, visible }) => ({
      urn, visible, state: match.stolen.some(({ id }) => id === urn.toLowerCase()) ? 'STOLEN' : '',
    })) ?? []
  }

  const actions = {
    start() {
      if (!ui.canStart || !compatible) return
      if (state.current === 'FIGHTING') {
        restore('Outfit restored. Start another test when ready.')
        return
      }
      if (state.current !== 'READY') return
      state.enter('LOADING')
      loadStarted = seconds
      ui.canStart = false
      ui.status = 'Reading your current outfit…'
    },
    returnItem() {
      const stolen = outfit.match?.stolen
      const item = stolen?.[stolen.length - 1]
      if (!item) return
      try {
        if (outfit.returnItem(item.id)) ui.action = 'Recovered ' + item.name
        updateRows()
      } catch (error) {
        console.error('[DRIP THIEF] Recovery:', error)
        restore('Wearable recovery stopped. Clearing your outfit override.')
      }
    },
  }
  setupUi(ui, actions)
  for (const pad of engine.getEntitiesByTag(ARENA.startTag)) {
    pointerEventsSystem.onPointerDown({
      entity: pad,
      opts: { button: KEY_MAP.priceTag, hoverText: 'START', maxDistance: ARENA.interactionDistance },
    }, () => {
      if (state.current === 'READY') actions.start()
    })
  }

  watchLocalRecovery(() => localId, () => restore('Test ended. Outfit restored.'))
  void getExplorerInformation({}).then(({ platform, agent }) => {
    compatible = platform === 'desktop' && agent === 'unity-explorer'
    if (!compatible) restore(CLIENT_REQUIRED)
    else state.enter('READY')
  }).catch(() => { ui.status = CLIENT_REQUIRED })
  if (DEBUG) void getRealm({}).then(({ realmInfo }) => {
    debugEnabled = realmInfo?.isPreview === true
  }).catch(() => {})

  engine.addSystem((dt) => {
    seconds += dt
    try {
      if (state.current === 'RESTORING') completeRestore()
      if (!compatible) return
      if (loadStarted !== undefined) {
        const candidate = readLocalProfile()
        const waited = seconds - loadStarted
        if (!candidate) {
          if (waited >= PROOF.visibilityWaitSeconds) restore('Profile unavailable. Wait a moment and try again.')
          return
        }
        localId = candidate.playerId
        if (waited < PROOF.visibilityWaitSeconds && candidate.wearables.some(({ visible }) => visible === undefined)) return
        loadStarted = undefined
        void outfit.start(candidate, getCatalog).then((match) => {
          if (!match) return
          state.enter('FIGHTING')
          matchStarted = seconds
          ui.button = 'END TEST'
          ui.status = match.practice
            ? 'Practice mode. Your actual outfit stays on.'
            : match.items.length + ' visible items can be stolen. E to test a transfer.'
          updateRows()
        }).catch((error) => {
          console.error('[DRIP THIEF] Outfit start:', error)
          restore('Outfit test could not start. Try again.')
        })
        return
      }
      const match = outfit.match
      ui.canStart = state.current === 'FIGHTING' || (state.current === 'READY' && Boolean(readLocalProfile()))
      if (!match) return
      if (seconds - matchStarted >= PROOF.matchSeconds) {
        finish('DEFEAT')
        return
      }
      if (debugEnabled && pressed(KEY_MAP.debugOutfit)) ui.showDebug = !ui.showDebug
      if (debugEnabled && pressed(KEY_MAP.debugReset)) {
        restore('Debug reset. Outfit restored.')
        return
      }
      if (pressed(KEY_MAP.confirm)) {
        const item = outfit.steal(seconds)
        if (!item) return
        ui.action = 'Stolen: ' + item.name
        updateRows()
        if (outfit.match && outfitIsEmpty(outfit.match.items.length, outfit.match.stolen.length)) finish('DEFEAT')
      }
    } catch (error) {
      console.error('[DRIP THIEF] Outfit test:', error)
      restore('Outfit test stopped. Clearing your outfit override.')
    }
  })
}
