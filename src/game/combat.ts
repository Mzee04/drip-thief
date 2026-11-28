import { ARENA, BATTLE } from '../config'
import { distanceXZ, mix, withinLane, type Position } from '../systems/collisions'

export type Attack = 'sweep' | 'charge' | 'photo'
export type AttackStage = 'idle' | 'warning' | 'active' | 'counter' | 'recovery'
export type AttackPlan = {
  kind: Attack
  origin: Position
  endpoint: Position
  zones: readonly Position[]
}

const early: readonly Attack[] = ['sweep', 'charge']
const late: readonly Attack[] = ['sweep', 'charge', 'photo', 'charge']

const clamp = (coordinate: number) => Math.min(ARENA.safeMax, Math.max(ARENA.safeMin, coordinate))

export function planAttack(kind: Attack, origin: Position, target: Position): AttackPlan {
  let x = target.x - origin.x
  let z = target.z - origin.z
  if (Math.abs(x) + Math.abs(z) < 0.01) z = -1
  const length = Math.hypot(x, z)
  x /= length
  z /= length
  const reach = Math.min(
    x === 0 ? Infinity : ((x > 0 ? ARENA.safeMax : ARENA.safeMin) - origin.x) / x,
    z === 0 ? Infinity : ((z > 0 ? ARENA.safeMax : ARENA.safeMin) - origin.z) / z,
  )
  const endpoint = { x: origin.x + x * reach, y: origin.y, z: origin.z + z * reach }
  const zones = [0, BATTLE.photoOffset, -BATTLE.photoOffset].map((offset) => ({
    x: clamp(target.x - z * offset),
    y: ARENA.center.y,
    z: clamp(target.z + x * offset),
  }))
  return { kind, origin, endpoint, zones }
}

export function attackHits(plan: AttackPlan, player: Position, previous: number, current: number) {
  switch (plan.kind) {
    case 'sweep': {
      const range = distanceXZ(player, plan.origin)
      return player.y < BATTLE.jumpClearHeight &&
        range >= previous * BATTLE.sweepRadius - BATTLE.sweepBand &&
        range <= current * BATTLE.sweepRadius + BATTLE.sweepBand
    }
    case 'charge':
      return withinLane(player, mix(plan.origin, plan.endpoint, previous),
        mix(plan.origin, plan.endpoint, current), BATTLE.chargeHalfWidth)
    case 'photo':
      return plan.zones.some((zone) => distanceXZ(player, zone) <= BATTLE.photoRadius)
  }
}

type CombatHooks = {
  warning(plan: AttackPlan, seconds: number): void
  active(plan: AttackPlan): void
  hit(plan: AttackPlan): void
  counter(plan: AttackPlan): void
  recovery(): void
  frame(plan: AttackPlan, stage: AttackStage, progress: number): void
}

export function createCombat(hooks: CombatHooks) {
  let stage: AttackStage = 'idle'
  let remaining = BATTLE.firstAttackDelay
  let duration = BATTLE.firstAttackDelay
  let plan: AttackPlan | undefined
  let used = 0
  let attackPhase = 1
  let hit = false

  function setStage(next: AttackStage, seconds: number) {
    stage = next
    remaining = duration = seconds
  }

  return {
    get stage() { return stage },
    get plan() { return plan },
    reset() {
      setStage('idle', BATTLE.firstAttackDelay)
      plan = undefined
      hit = false
      used = 0
      attackPhase = 1
    },
    tick(dt: number, phase: number, supportedHealth: number, origin: Position, target: Position) {
      const elapsedBefore = duration - remaining
      remaining -= dt
      const progress = Math.min(1, (duration - remaining) / duration)
      if (stage === 'idle' && remaining <= 0) {
        if (attackPhase !== phase) {
          attackPhase = phase
          used = 0
        }
        const order = phase === 1 ? early : late
        plan = planAttack(order[used++ % order.length], origin, target)
        hit = false
        const assist = Math.max(0, BATTLE.maxHealthForAssist + 1 - supportedHealth)
        const warning = BATTLE.warningSeconds - (phase - 1) * BATTLE.phaseWarningDecrease +
          assist * BATTLE.lowHealthWarningBonus
        setStage('warning', Math.max(BATTLE.minWarningSeconds, warning))
        hooks.warning(plan, duration)
        return
      }
      if (!plan) return
      if (stage === 'warning' || stage === 'active') hooks.frame(plan, stage, progress)
      if (stage === 'active' && !hit && attackHits(plan, target, elapsedBefore / duration, progress)) {
        hit = true
        hooks.hit(plan)
      }
      if (remaining > 0) return

      if (stage === 'warning') {
        setStage('active', BATTLE.activeSeconds)
        hooks.active(plan)
      } else if (stage === 'active' && !hit) {
        setStage('counter', plan.kind === 'charge' ? BATTLE.chargeStunSeconds : BATTLE.counterSeconds)
        hooks.counter(plan)
      } else if (stage === 'active' || stage === 'counter') {
        setStage('recovery', BATTLE.recoverySeconds)
        hooks.recovery()
      } else if (stage === 'recovery') {
        plan = undefined
        setStage('idle', BATTLE.betweenAttacks[phase - 1])
      }
    },
  }
}
