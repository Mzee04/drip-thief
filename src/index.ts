import { engine, InputAction, inputSystem, PointerEventType } from '@dcl/sdk/ecs'
import { getExplorerInformation, getRealm } from '~system/Runtime'
import { createCatalog } from './avatar/catalog'
import { readLocalProfile } from './avatar/profile'
import { createLocalOutfit, watchLocalRecovery } from './avatar/recovery'
import { BOSS, DEBUG, PROOF } from './config'
import { type OutfitRow, setupUi } from './ui'

const CLIENT_REQUIRED = 'Requires Decentraland desktop 0.199.0 or later.'

export function main() {
  const boss = engine.getEntitiesByTag(BOSS.tag)[Symbol.iterator]().next().value
  if (boss === undefined) throw new Error('Proof scene is missing the Stylist tag')

  const outfit = createLocalOutfit(boss)
  const getCatalog = createCatalog(fetch)
  let seconds = 0
  let loadStarted: number | undefined
  let matchStarted = 0
  let localId: string | undefined
  let restoring = false
  let compatible = false
  const ui = {
    status: 'Confirm to test your outfit. Changes are temporary and scene-only.',
    action: '',
    rows: [] as OutfitRow[],
    button: 'START TEST',
    canStart: false,
    showDebug: false,
  }

  function restore(message: string) {
    localId = undefined
    loadStarted = undefined
    restoring = true
    ui.status = message
    ui.action = ''
    ui.rows = []
    try {
      outfit.restoreOutfit()
      restoring = false
      ui.button = 'START TEST'
    } catch (error) {
      console.error('[DRIP THIEF] Restore will retry:', error)
    }
  }

  function updateRows() {
    const match = outfit.match
    ui.rows = match?.snapshot.wearables.map(({ urn, visible }) => ({
      urn, visible, state: match.stolen.some(({ id }) => id === urn.toLowerCase()) ? 'STOLEN' : '',
    })) ?? []
  }

  setupUi(ui, {
    start() {
      if (!ui.canStart || !compatible || restoring) return
      if (outfit.match) {
        restore('Outfit restored. Start another test when ready.')
        return
      }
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
  })

  watchLocalRecovery(() => localId, () => restore('Test ended. Outfit restored.'))
  void getExplorerInformation({}).then(({ platform, agent }) => {
    compatible = platform === 'desktop' && agent === 'unity-explorer'
    if (!compatible) restore(CLIENT_REQUIRED)
  }).catch(() => { ui.status = CLIENT_REQUIRED })
  if (DEBUG) void getRealm({}).then(({ realmInfo }) => {
    ui.showDebug = realmInfo?.isPreview === true
  }).catch(() => {})

  engine.addSystem((dt) => {
    seconds += dt
    try {
      if (restoring) {
        outfit.restoreOutfit()
        restoring = false
        ui.button = 'START TEST'
      }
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
      ui.canStart = Boolean(match || (!localId && readLocalProfile()))
      if (!match) return
      if (seconds - matchStarted >= PROOF.matchSeconds) {
        restore('Time expired. Your original outfit has been restored.')
        return
      }
      if (ui.showDebug && inputSystem.isTriggered(InputAction.IA_SECONDARY, PointerEventType.PET_DOWN)) {
        restore('Debug reset. Outfit restored.')
        return
      }
      if (inputSystem.isTriggered(InputAction.IA_PRIMARY, PointerEventType.PET_DOWN)) {
        const item = outfit.steal(seconds)
        if (!item) return
        ui.action = 'Stolen: ' + item.name
        updateRows()
        if (outfit.match?.items.length === outfit.match?.stolen.length) {
          restore('Test ended. Your original outfit has been restored.')
        }
      }
    } catch (error) {
      console.error('[DRIP THIEF] Outfit test:', error)
      restore('Outfit test stopped. Clearing your outfit override.')
    }
  })
}
