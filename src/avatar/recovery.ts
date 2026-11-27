import { AvatarBase, AvatarShape, PlayerIdentityData, engine } from '@dcl/sdk/ecs'
import { onLeaveScene } from '@dcl/sdk/players'
import { getRealm } from '~system/Runtime'
import { PROOF } from '../config'
import type { createBossWardrobe } from '../boss/stylist'
import { createOutfit } from './outfit'

export function createLocalOutfit(boss: ReturnType<typeof createBossWardrobe>) {
  const player = engine.PlayerEntity
  return createOutfit({
    ...boss,
    writePlayer(appearance, wearables) {
      AvatarShape.createOrReplace(player, { id: '', emotes: [], ...appearance, wearables })
    },
    clearPlayer() {
      AvatarShape.deleteFrom(player)
    },
  })
}

export function watchLocalRecovery(activePlayer: () => string | undefined, recover: (reason: 'exit' | 'disconnect') => void) {
  const player = engine.PlayerEntity
  onLeaveScene((id) => {
    if (id === activePlayer()) recover('exit')
  })
  PlayerIdentityData.onChange(player, (identity) => {
    const active = activePlayer()
    if (active && identity?.address !== active) recover('disconnect')
  })
  AvatarBase.onChange(player, (base) => {
    if (!base && activePlayer()) recover('disconnect')
  })

  let elapsed = 0
  let pending = false
  let wasConnected = false
  engine.addSystem((dt) => {
    elapsed += dt
    if (pending || elapsed < PROOF.connectionPollSeconds) return
    elapsed = 0
    pending = true
    void getRealm({}).then(({ realmInfo }) => {
      const connected = realmInfo?.isConnectedSceneRoom
      const disconnected = connected === false && wasConnected
      wasConnected = connected === true
      if (disconnected && activePlayer()) recover('disconnect')
    }).catch(() => {
      if (wasConnected && activePlayer()) recover('disconnect')
      wasConnected = false
    }).finally(() => { pending = false })
  })
}
