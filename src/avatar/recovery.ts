import { AvatarBase, AvatarShape, PlayerIdentityData, engine, type Entity } from '@dcl/sdk/ecs'
import { onLeaveScene } from '@dcl/sdk/players'
import { getRealm } from '~system/Runtime'
import { PROOF } from '../config'
import { bossWearables, createOutfit } from './outfit'

export function createLocalOutfit(boss: Entity) {
  const player = engine.PlayerEntity
  const baseBody = AvatarShape.get(boss).bodyShape
  const baseLook = bossWearables([])
  return createOutfit({
    writePlayer(appearance, wearables) {
      AvatarShape.createOrReplace(player, { id: '', emotes: [], ...appearance, wearables })
    },
    clearPlayer() {
      AvatarShape.deleteFrom(player)
    },
    writeBoss(appearance, wearables) {
      const shape = AvatarShape.getMutable(boss)
      shape.bodyShape = appearance.bodyShape
      shape.wearables = wearables
    },
    resetBoss() {
      const shape = AvatarShape.getMutable(boss)
      shape.bodyShape = baseBody
      shape.wearables = baseLook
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
