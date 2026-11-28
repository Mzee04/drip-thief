import { Color4 } from '@dcl/sdk/math'
import ReactEcs, { Label, ReactEcsRenderer, UiEntity } from '@dcl/sdk/react-ecs'
import type { OutfitItem } from '../avatar/outfit'
import { PALETTE } from '../config'
import { TOTAL_TAGS } from '../game/health'
import type { Result } from '../game/scoring'
import type { GameState } from '../game/state'
import { CLIENT_REQUIRED, SCENE_ONLY } from './tutorial'
import { timeLabel } from './results'
import { debugPanel } from './debug'

const tint = (hex: string, a = 1) => {
  const color = Color4.fromHexString(hex + 'FF')
  return { ...color, a }
}
const ink = tint(PALETTE.white)
const shell = tint(PALETTE.obsidian, 0.94)
const cyan = tint(PALETTE.cyan)
const pink = tint(PALETTE.pink)
const gold = tint(PALETTE.gold)
const phases = ['Casual Friday', 'Haute Couture', 'Final Look']
const pct = (value: number) => `${value}%` as const

export type GameHud = {
  mode: GameState
  canStart: boolean
  practice: boolean
  reduced: boolean
  seconds: number
  phase: number
  hp: number
  items: readonly OutfitItem[]
  stolen: readonly OutfitItem[]
  tags: number
  banner?: { title: string; hint: string; color: string }
  status: string
  result?: Result
  debug: readonly string[]
}

function label(value: string, size: number, height: number, color = ink) {
  return <Label value={value} fontSize={size} color={color} textAlign="middle-center"
    uiTransform={{ width: '100%', height, flexShrink: 0 }} />
}

function action(copy: string, onMouseDown: () => void, background = '#443367', width = 200) {
  return <UiEntity onMouseDown={onMouseDown} uiBackground={{ color: tint(background) }}
    uiTransform={{ width, height: 35, margin: { top: 7 }, justifyContent: 'center', alignItems: 'center' }}>
    {label(copy, 16, 30)}
  </UiEntity>
}

export function setupGameHud(view: GameHud, actions: { start(): void; reset(): void; effects(): void }) {
  ReactEcsRenderer.setUiRenderer(() => {
    const inFight = view.mode === 'FIGHTING'
    const hp = Math.max(0, view.hp)
    const won = view.result?.outcome === 'VICTORY'
    return <UiEntity uiTransform={{ width: '100%', height: '100%' }}>
      {inFight && <UiEntity uiTransform={{
        positionType: 'absolute', position: { top: 12, left: '28%', right: '28%' }, height: 89,
        padding: { left: 12, right: 12, top: 6, bottom: 6 }, flexDirection: 'column',
      }} uiBackground={{ color: shell }}>
        {label('THE STYLIST', 23, 28, pink)}
        {label('PHASE ' + view.phase + ' · ' + phases[view.phase - 1] + '   /   ' + timeLabel(view.seconds), 17, 24)}
        <UiEntity uiTransform={{ width: '100%', height: 9 }} uiBackground={{ color: tint('#302442') }}>
          <UiEntity uiTransform={{ width: pct(hp / TOTAL_TAGS * 100), height: '100%' }}
            uiBackground={{ color: view.phase === 3 ? gold : pink }} />
        </UiEntity>
        {label(hp + ' / ' + TOTAL_TAGS + ' PRICE TAGS', 13, 16)}
      </UiEntity>}
      {inFight && <UiEntity uiTransform={{
        positionType: 'absolute', position: { bottom: 13, left: '23%', right: '23%' }, padding: 7,
        alignItems: 'center', flexDirection: 'column',
      }} uiBackground={{ color: shell }}>
        {label((view.practice ? 'PRACTICE SLOTS' : 'OUTFIT INTEGRITY') + '  ' +
          (view.items.length - view.stolen.length) + ' / ' + view.items.length, 17, 22, cyan)}
        <UiEntity uiTransform={{ width: '100%', flexDirection: 'row', justifyContent: 'center', height: 45 }}>
          {view.items.map((item) => {
            const lost = view.stolen.some(({ id }) => id === item.id)
            return <UiEntity key={item.id} uiBackground={{ color: tint(lost ? '#543248' : '#243746') }} uiTransform={{
              width: pct(100 / view.items.length), margin: { left: 3, right: 3 },
              height: 42, alignItems: 'center', flexDirection: 'column',
            }}>
              {label(item.name, 13, 19)}
              {label(lost ? '× STOLEN' : '✓ SAFE', 12, 18, lost ? pink : cyan)}
            </UiEntity>
          })}
        </UiEntity>
        {label(view.tags > 0 ? 'RECOVER ' + view.tags + ' TAGS  ·  AIM AND CLICK' : 'WASD MOVE  ·  SPACE JUMP', 14, 19)}
      </UiEntity>}
      {view.banner && <UiEntity uiTransform={{
        positionType: 'absolute', position: { top: '18%', left: '29%', right: '29%' },
        padding: 8, flexDirection: 'column',
      }} uiBackground={{ color: shell }}>
        {label(view.banner.title, 24, 34, tint(view.banner.color))}
        {label(view.banner.hint, 15, 22)}
      </UiEntity>}
      {!inFight && <UiEntity uiTransform={{
        positionType: 'absolute', position: { left: 75, bottom: 70 }, width: 405, maxWidth: '55%',
        padding: 13, flexDirection: 'column', alignItems: 'center',
      }} uiBackground={{ color: shell }}>
        {label(view.result ? (won ? 'DRIP RESTORED' : 'GAME OVER') : 'BRING YOUR DRIP.', 30, 42, won ? gold : pink)}
        {label(view.result ? (won ? 'Victory! Your outfit is restored.' : 'The Stylist won this round.')
          : 'Dodge THE STYLIST. Recover stolen price tags.', 16, 24)}
        {view.result ? label(won ? 'TIME ' + timeLabel(view.result.elapsed) + '   SCORE ' + view.result.points
          + '   RANK ' + view.result.rank : 'Your original appearance has been restored.', 15, 25)
          : <UiEntity uiTransform={{ width: '100%', flexDirection: 'column' }}>
            {label('Your outfit is your health.', 17, 23, cyan)}
            {label(SCENE_ONLY, 13, 23)}
            {label(CLIENT_REQUIRED, 13, 22)}
          </UiEntity>}
        {view.status && label(view.status, 14, 24)}
        {view.canStart && action(view.result ? (won ? 'PLAY AGAIN' : 'TRY AGAIN') : 'START FIGHT', actions.start)}
        {action('REDUCED EFFECTS ' + (view.reduced ? 'ON' : 'OFF'), actions.effects, '#282137')}
      </UiEntity>}
      {inFight && <UiEntity uiTransform={{ positionType: 'absolute', position: { top: 109, right: 62 },
        alignItems: 'center', flexDirection: 'column', width: 165 }}>
        {action('RESET FIGHT', actions.reset, '#282137', 145)}
        {label('Esc frees the cursor', 12, 18)}
      </UiEntity>}
      {debugPanel(view.debug)}
    </UiEntity>
  }, { screenInset: 'interactable', virtualWidth: 1440, virtualHeight: 900 })
}
