import { MainCamera, Transform, VirtualCamera, engine } from '@dcl/sdk/ecs'
import { Quaternion } from '@dcl/sdk/math'
import { BATTLE } from '../config'
import type { Position } from './collisions'

export function createFightCamera() {
  const cinematic = engine.addEntity()
  Transform.create(cinematic)
  VirtualCamera.create(cinematic, {
    fov: 57,
    defaultTransition: { transitionMode: VirtualCamera.Transition.Time(0.42) },
  })
  let shot: 'intro' | 'victory' | undefined
  let began = 0

  function clear() {
    if (!shot) return
    if (MainCamera.has(engine.CameraEntity)) MainCamera.getMutable(engine.CameraEntity).virtualCameraEntity = undefined
    shot = undefined
  }

  function frame(focus: Position, fraction: number) {
    const orbit = shot === 'victory'
    const theta = orbit ? -1 + fraction * 2.5 : -0.48 + fraction * 0.88
    const radius = orbit ? 4.1 : 9
    const clamp = (value: number) => Math.min(31, Math.max(1, value))
    const position = {
      x: clamp(focus.x + Math.sin(theta) * radius),
      y: focus.y + (orbit ? 2.4 : 4.25),
      z: clamp(focus.z - Math.cos(theta) * radius),
    }
    const transform = Transform.getMutable(cinematic)
    transform.position = position
    transform.rotation = Quaternion.fromLookAt(position, { ...focus, y: focus.y + (orbit ? 1.2 : 2.9) })
  }

  return {
    clear,
    get playing() { return shot !== undefined },
    get showingVictory() { return shot === 'victory' },
    start(type: 'intro' | 'victory', focus: Position, now: number) {
      shot = type
      began = now
      frame(focus, 0)
      MainCamera.createOrReplace(engine.CameraEntity, { virtualCameraEntity: cinematic })
    },
    tick(focus: Position, now: number) {
      if (!shot) return
      const limit = shot === 'intro' ? BATTLE.introPanSeconds : BATTLE.victoryOrbitSeconds
      const fraction = (now - began) / limit
      if (fraction >= 1) clear()
      else frame(focus, fraction)
    },
  }
}
