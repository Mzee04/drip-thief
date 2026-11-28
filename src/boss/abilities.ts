import { Material, MeshRenderer, Transform, VisibilityComponent, engine, type Entity } from '@dcl/sdk/ecs'
import { Color3, Color4, Quaternion, Vector3 } from '@dcl/sdk/math'
import { ARENA, BATTLE, PALETTE } from '../config'
import { distanceXZ, type Position } from '../systems/collisions'

export function glow(color: string, emissiveIntensity = 0.7) {
  return {
    albedoColor: Color4.fromHexString(color + 'FF'),
    emissiveColor: Color3.fromHexString(color),
    emissiveIntensity,
    metallic: 0,
    roughness: 0.85,
  }
}

export function effectMesh(shape: 'box' | 'disk', color: string): Entity {
  const entity = engine.addEntity()
  Transform.create(entity)
  VisibilityComponent.create(entity, { visible: false })
  if (shape === 'box') MeshRenderer.setBox(entity)
  else MeshRenderer.setCylinder(entity)
  Material.setPbrMaterial(entity, glow(color))
  return entity
}

export function setVisible(entity: Entity, visible: boolean) {
  const current = VisibilityComponent.get(entity)
  if (current.visible !== visible) VisibilityComponent.getMutable(entity).visible = visible
}

export function placeRing(entities: readonly Entity[], origin: Position, radius: number, y: number, width: number) {
  for (const [i, entity] of entities.entries()) {
    const angle = i * Math.PI * 2 / entities.length
    const x = origin.x + Math.cos(angle) * radius
    const z = origin.z + Math.sin(angle) * radius
    if (x < 0.2 || z < 0.2 || x > 31.8 || z > 31.8) {
      setVisible(entity, false)
      continue
    }
    const transform = Transform.getMutable(entity)
    transform.position = Vector3.create(x, y, z)
    transform.rotation = Quaternion.fromEulerDegrees(0, -angle * 180 / Math.PI, 0)
    transform.scale = Vector3.create(width, 0.04, radius * Math.PI * 2 / entities.length * 0.93)
    setVisible(entity, true)
  }
}

export function createDizzyRing() {
  const sparks = Array.from({ length: BATTLE.dizzyCount }, () => effectMesh('box', PALETTE.gold))
  return {
    hide() { sparks.forEach((entity) => setVisible(entity, false)) },
    orbit(origin: Position, elapsed: number) {
      for (const [i, entity] of sparks.entries()) {
        const angle = elapsed * 3 + i * Math.PI * 2 / sparks.length
        const transform = Transform.getMutable(entity)
        transform.position = {
          x: origin.x + Math.cos(angle) * BATTLE.dizzyRadius,
          y: origin.y + BATTLE.dizzyHeight + Math.sin(2 * angle) * 0.12,
          z: origin.z + Math.sin(angle) * BATTLE.dizzyRadius,
        }
        transform.scale = Vector3.create(0.2, 0.12, 0.2)
        setVisible(entity, true)
      }
    },
  }
}

export function closestRack(endpoint: Position) {
  let closest: Position = endpoint
  let distance = Infinity
  for (const rack of engine.getEntitiesByTag(ARENA.rackTag)) {
    const position = Transform.get(rack).position
    const separation = distanceXZ(position, endpoint)
    if (separation < distance) {
      closest = { x: position.x, y: ARENA.center.y, z: position.z }
      distance = separation
    }
  }
  return closest
}
