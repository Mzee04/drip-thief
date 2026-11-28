import { AvatarShape, EngineInfo, engine, pointerEventsSystem } from '@dcl/sdk/ecs'
import { getExplorerInformation, getRealm } from '~system/Runtime'
import { createCatalog } from '../avatar/catalog'
import { readLocalProfile } from '../avatar/profile'
import { createLocalOutfit, watchLocalRecovery } from '../avatar/recovery'
import { closestRack } from '../boss/abilities'
import { attackText, createAttackView, createCues } from '../boss/attacks'
import { createCatwalkEffects } from '../boss/catwalkEffects'
import { createBossWardrobe, createStylistMotion, findStylist } from '../boss/stylist'
import { createPriceTags, type PriceTag } from '../collectibles/priceTags'
import { ARENA, BATTLE, DEBUG, FACE, PALETTE, PROOF } from '../config'
import { createCombat, type Attack } from '../game/combat'
import { getExposedTagCount, getPhase, getRoundOutcome, TOTAL_TAGS } from '../game/health'
import { scoreMatch, type Result } from '../game/scoring'
import { createGameState, type Outcome } from '../game/state'
import { setupGameHud, type GameHud } from '../ui/hud'
import { CLIENT_REQUIRED } from '../ui/tutorial'
import { createFightCamera } from './camera'
import { mix } from './collisions'
import { KEY_MAP, pressed } from './input'
import { createMovement, moveLocalPlayer, playerPosition } from './movement'

export function setupGameLoop() {
  const state = createGameState()
  const boss = findStylist()
  const wardrobe = createBossWardrobe(boss)
  const stylist = createStylistMotion(boss)
  const outfit = createLocalOutfit(wardrobe)
  const getCatalog = createCatalog(fetch)
  const movement = createMovement()
  const camera = createFightCamera()
  const cues = createCues()
  const attackView = createAttackView()
  const catwalk = createCatwalkEffects()
  const priceTags = createPriceTags(grabTag)
  const seen = new Set<Attack>()
  let now = 0
  let loadedAt: number | undefined
  let fightAt = 0
  let countdownUntil: number | undefined
  let countdownLabel: number | undefined
  let bannerUntil = 0
  let introPlayed = false
  let announced = false
  let localId: string | undefined
  let compatible = false
  let debugEnabled = false
  let showDebug = false
  let recovered = 0
  let pendingResult: Result | undefined
  const noItems: GameHud['items'] = []
  const noDebug: GameHud['debug'] = []

  const view: GameHud = {
    mode: state.current, canStart: false, reduced: false, practice: false,
    seconds: PROOF.matchSeconds, phase: 1, hp: TOTAL_TAGS,
    items: noItems, stolen: noItems, tags: 0, status: 'Waiting for your avatar…', debug: noDebug,
  }

  function announce(title: string, hint: string, color: string, duration: number) {
    view.banner = { title, hint, color }
    bannerUntil = now + duration
  }

  const combat = createCombat({
    warning(plan, seconds) {
      const copy = attackText[plan.kind]
      const first = !seen.has(plan.kind)
      seen.add(plan.kind)
      const title = first ? 'ATTACK ' + copy.order + '/3 ' + copy.title : copy.title
      announce(title, copy.hint, copy.color, first ? Math.max(seconds, BATTLE.firstUseCardSeconds) : seconds)
      cues.play(plan.kind)
      if (plan.kind === 'charge') stylist.emote('handsair')
      attackView.frame(plan, 'warning', 0, view.reduced)
    },
    active(plan) {
      if (plan.kind === 'charge') stylist.move(plan.endpoint, now, BATTLE.activeSeconds)
    },
    hit(plan) {
      if (plan.kind === 'photo') {
        movement.freeze(now + BATTLE.freezeSeconds)
        announce('CAUGHT BY THE FLASH', 'MOVE AGAIN IN A MOMENT', PALETTE.teal, BATTLE.freezeSeconds)
        return
      }
      const item = outfit.steal(now)
      if (!item) return
      const player = playerPosition()
      if (player) catwalk.theft(player, stylist.position(), now)
      if (plan.kind === 'charge') movement.knockback(mix(plan.origin, plan.endpoint, 0.28))
      cues.play('theft')
      announce('STOLEN · ' + item.name, 'DODGE TO OPEN A COUNTER', PALETTE.pink, BATTLE.counterSeconds)
    },
    counter(plan) {
      attackView.hide()
      const player = playerPosition() ?? ARENA.fightSpawn
      const charge = plan.kind === 'charge'
      const origin = charge ? closestRack(plan.endpoint) : stylist.position()
      if (charge) stylist.move(origin, now, 0.25)
      stylist.stun(now)
      priceTags.show(origin, player, getExposedTagCount(view.hp, charge), outfit.match?.stolen ?? [])
      announce(charge ? 'THE STYLIST IS STUNNED' : 'COUNTER OPEN',
        'CLICK A CYAN TAG OR PRESS E NEARBY', PALETTE.cyan,
        charge ? BATTLE.chargeStunSeconds : BATTLE.counterSeconds)
    },
    recovery() {
      attackView.hide()
      priceTags.hide()
      stylist.endStun()
      stylist.move(ARENA.center, now)
    },
    frame(plan, stage, fraction) { attackView.frame(plan, stage, fraction, view.reduced) },
  })

  function fail(error: unknown) {
    console.error('[DRIP THIEF]', error)
    restore('Fight interrupted. Your original appearance has been restored.')
  }

  function grabTag(tag: PriceTag) {
    if (state.current !== 'FIGHTING' || combat.stage !== 'counter' || !priceTags.consume(tag.slot)) return
    try {
      if (tag.item) {
        const item = outfit.returnItem(tag.item.id)
        if (item) {
          recovered++
          const player = playerPosition()
          if (player) catwalk.recovery(player, now)
          announce('RECOVERED · ' + item.name, 'YOUR OUTFIT INTEGRITY IS BACK UP', PALETTE.cyan, BATTLE.counterSeconds)
        }
      }
      view.hp--
      cues.play('recovery')
      checkOutcome()
    } catch (error) {
      fail(error)
    }
  }

  function restore(status: string, result?: Result) {
    localId = undefined
    loadedAt = undefined
    pendingResult = result
    if (state.current !== 'RESTORING') state.enter('RESTORING')
    view.status = status
    view.banner = undefined
    view.canStart = false
    try { completeRestore() } catch (error) { console.error('[DRIP THIEF] Restore will retry:', error) }
  }

  function completeRestore() {
    outfit.restoreOutfit()
    if (!outfit.overrideCleared) return
    movement.reset()
    camera.clear()
    attackView.hide()
    catwalk.reset()
    cues.stop()
    priceTags.hide()
    combat.reset()
    stylist.reset()
    countdownUntil = undefined
    countdownLabel = undefined
    view.result = pendingResult
    state.enter('READY')
    if (pendingResult?.outcome === 'VICTORY') {
      AvatarShape.getMutable(boss).wearables = [...FACE]
      stylist.emote('dab')
      cues.play('victory')
      const player = playerPosition()
      if (player && !view.reduced) {
        catwalk.celebrate(player, now)
        camera.start('victory', player, now)
      }
    }
    pendingResult = undefined
  }

  function finish(outcome: Outcome) {
    if (state.current !== 'FIGHTING') return
    state.enter(outcome)
    const result = scoreMatch(outcome, now - fightAt, TOTAL_TAGS - view.hp, recovered)
    restore('', result)
  }

  function checkOutcome() {
    const match = outfit.match
    if (!match || state.current !== 'FIGHTING') return false
    const outcome = getRoundOutcome(view.hp, view.seconds, match.items.length, match.stolen.length)
    if (!outcome) return false
    finish(outcome)
    return true
  }

  function start() {
    if (!compatible || !view.canStart || state.current !== 'READY' || !outfit.overrideCleared) return
    state.enter('LOADING')
    loadedAt = now
    view.result = undefined
    view.canStart = false
    view.status = 'Reading your current outfit…'
    camera.clear()
    wardrobe.resetBoss()
  }

  function beginFight() {
    const match = outfit.match
    if (!match || state.current !== 'LOADING') return
    state.enter('FIGHTING')
    view.hp = TOTAL_TAGS
    view.phase = 1
    view.seconds = PROOF.matchSeconds
    view.status = ''
    view.practice = match.practice
    recovered = 0
    seen.clear()
    combat.reset()
    const first = !introPlayed
    introPlayed = true
    fightAt = now
    countdownUntil = now + BATTLE.countdownSeconds
    countdownLabel = undefined
    if (first && !view.reduced) {
      camera.start('intro', stylist.position(), now)
      stylist.emote('wave')
    }
    void moveLocalPlayer(ARENA.fightSpawn).catch((error) => {
      if (outfit.match === match && state.current === 'FIGHTING') fail(error)
    })
  }

  const actions = {
    start,
    reset() {
      restore('Outfit restored. Ready when you are.')
      void moveLocalPlayer(ARENA.spawn).catch((error) => console.error('[DRIP THIEF] Spawn:', error))
    },
    effects() {
      view.reduced = !view.reduced
      if (view.reduced) camera.clear()
    },
  }

  setupGameHud(view, actions)
  for (const pad of engine.getEntitiesByTag(ARENA.startTag)) {
    pointerEventsSystem.onPointerDown({
      entity: pad,
      opts: { button: KEY_MAP.priceTag, hoverText: 'START FIGHT', maxDistance: ARENA.interactionDistance },
    }, start)
  }

  watchLocalRecovery(() => localId, () => restore('Fight ended. Your original appearance has been restored.'))
  void getExplorerInformation({}).then(({ platform, agent }) => {
    compatible = platform === 'desktop' && agent === 'unity-explorer'
    view.status = compatible ? '' : CLIENT_REQUIRED
    state.enter('READY')
  }).catch(() => { view.status = CLIENT_REQUIRED })
  if (DEBUG) void getRealm({}).then(({ realmInfo }) => {
    debugEnabled = realmInfo?.isPreview === true
  }).catch(() => {})

  function updateLoading() {
    if (loadedAt === undefined) return
    const snapshot = readLocalProfile()
    const waited = now - loadedAt
    if (!snapshot) {
      if (waited >= PROOF.visibilityWaitSeconds) restore('Profile unavailable. Try again in a moment.')
      return
    }
    localId = snapshot.playerId
    if (waited < PROOF.visibilityWaitSeconds && snapshot.wearables.some(({ visible }) => visible === undefined)) return
    loadedAt = undefined
    void outfit.start(snapshot, getCatalog).then((match) => { if (match) beginFight() }).catch(fail)
  }

  engine.addSystem((dt) => {
    now += dt
    try {
      if (state.current === 'RESTORING') completeRestore()
      if (!compatible) return
      if (now >= bannerUntil) view.banner = undefined
      const player = playerPosition()
      if (!player) return
      const info = EngineInfo.getOrNull(engine.RootEntity)
      if (!announced && info && !info.sceneHidden) {
        announced = true
        announce('THE STYLIST', 'She takes your look. Win it back.', PALETTE.pink, BATTLE.introCardSeconds)
      }
      view.canStart = state.current === 'READY'
      if (state.current === 'LOADING') updateLoading()
      if (state.current === 'READY' && pressed(KEY_MAP.confirm)) start()
      const fighting = state.current === 'FIGHTING'
      catwalk.tick(now, stylist.position(), view.phase, fighting, camera.showingVictory, outfit.match?.stolen.length ?? 0,
        combat.stage === 'counter', view.reduced)
      camera.tick(fighting && countdownUntil !== undefined ? stylist.position() : player, now)
      stylist.tick(now, player, fighting)
      movement.tick(now)
      if (!fighting) return
      const match = outfit.match
      if (!match) throw new Error('Fight is missing its outfit snapshot')
      if (debugEnabled && pressed(KEY_MAP.debugOutfit)) showDebug = !showDebug
      if (debugEnabled && pressed(KEY_MAP.debugReset)) { actions.reset(); return }
      view.debug = showDebug ? match.snapshot.wearables.map(({ urn, visible }) => String(visible) + ' ' + urn) : noDebug
      view.seconds = Math.max(0, Math.ceil(PROOF.matchSeconds - (now - fightAt)))
      if (checkOutcome()) return

      if (countdownUntil !== undefined) {
        if (pressed(KEY_MAP.confirm)) camera.clear()
        const count = Math.ceil(countdownUntil - now)
        if (count > 0 && count !== countdownLabel) {
          countdownLabel = count
          announce(String(count), view.practice ? 'PRACTICE MODE · YOUR REAL OUTFIT STAYS ON' : 'GET READY · E SKIPS INTRO',
            PALETTE.gold, 1)
        }
        if (count > 0) return
        countdownUntil = undefined
        camera.clear()
        stylist.move(ARENA.center, now)
      }
      view.phase = getPhase(view.hp)
      combat.tick(dt, view.phase, match.items.length, ARENA.center, player)
      if (combat.stage === 'counter' && pressed(KEY_MAP.confirm)) priceTags.grabNearest(player)
      priceTags.tick(now, view.reduced)
      checkOutcome()
    } catch (error) {
      fail(error)
    } finally {
      view.mode = state.current
      view.items = outfit.match?.items ?? noItems
      view.stolen = outfit.match?.stolen ?? noItems
      view.tags = priceTags.available
      if (state.current !== 'FIGHTING') view.debug = noDebug
    }
  })
}
