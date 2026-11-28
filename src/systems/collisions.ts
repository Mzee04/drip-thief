export type Position = { x: number; y: number; z: number }

export function distanceXZ(a: Position, b: Position) {
  return Math.hypot(a.x - b.x, a.z - b.z)
}

export function mix(a: Position, b: Position, amount: number): Position {
  return { x: a.x + (b.x - a.x) * amount, y: a.y + (b.y - a.y) * amount, z: a.z + (b.z - a.z) * amount }
}

export function withinLane(point: Position, from: Position, to: Position, halfWidth: number) {
  const x = to.x - from.x
  const z = to.z - from.z
  const lengthSquared = x * x + z * z
  if (lengthSquared === 0) return distanceXZ(point, from) <= halfWidth
  const fraction = ((point.x - from.x) * x + (point.z - from.z) * z) / lengthSquared
  return distanceXZ(point, mix(from, to, Math.max(0, Math.min(1, fraction)))) <= halfWidth
}
