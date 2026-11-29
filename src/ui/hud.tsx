import { Color4 } from '@dcl/sdk/math'
import ReactEcs, { Label, ReactEcsRenderer, UiEntity } from '@dcl/sdk/react-ecs'
import type { OutfitItem } from '../avatar/outfit'
import { PALETTE, PROOF } from '../config'
import { TOTAL_TAGS } from '../game/health'
import type { Result } from '../game/scoring'
import type { GameState } from '../game/state'
import { CLIENT_RECOMMENDED, SCENE_ONLY } from './tutorial'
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
const phaseNames = ['Casual Friday', 'Haute Couture', 'Final Look']
const tileNames: Record<OutfitItem['category'], string> = {
  hat: 'Hat', helmet: 'Helmet', top_head: 'Headwear', upper_body: 'Top',
  feet: 'Shoes', lower_body: 'Trousers', earring: 'Earring', tiara: 'Tiara', hands_wear: 'Gloves',
}
const pct = (value: number) => `${value}%` as const

export type GameHud = {
  mode: GameState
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

function label(value: string, size: number, height: number, color = ink, textWrap: 'wrap' | 'nowrap' = 'nowrap') {
  return <Label value={value} fontSize={size} color={color} textAlign="middle-center" textWrap={textWrap}
    uiTransform={{ width: '100%', height, flexShrink: 0 }} />
}

function action(copy: string, onMouseDown: () => void, background = '#443367', width = 200) {
  return <UiEntity onMouseDown={onMouseDown} uiBackground={{ color: tint(background) }}
    uiTransform={{ width, height: 35, margin: { top: 7 }, justifyContent: 'center', alignItems: 'center' }}>
    {label(copy, 16, 30)}
  </UiEntity>
}

export function setupGameHud(view: GameHud, actions: { start(): void; reset(): void; effects(): void }) {
  let helpOpen = true
  const toggleHelp = () => { helpOpen = !helpOpen }
  ReactEcsRenderer.setUiRenderer(() => {
    const inFight = view.mode === 'FIGHTING'
    const ready = view.mode === 'READY'
    const hp = Math.max(0, view.hp)
    const won = view.result?.outcome === 'VICTORY'
    const recoveryPrompt = view.tags === 1 ? 'RECOVER 1 TAG' : 'RECOVER ' + view.tags + ' TAGS'
    return <UiEntity uiTransform={{ width: '100%', height: '100%' }}>
      {inFight && <UiEntity uiTransform={{
        positionType: 'absolute', position: { top: 16, left: '30%', right: '30%' },
        padding: { left: 20, right: 20, top: 10, bottom: 9 }, flexDirection: 'column',
      }} uiBackground={{ color: shell }}>
        {label('THE STYLIST', 27, 34, pink)}
        {label('PHASE ' + view.phase + ' · ' + phaseNames[view.phase - 1] + '   /   ' + timeLabel(view.seconds), 20, 29)}
        <UiEntity uiTransform={{ width: '100%', height: 9, margin: { top: 3 } }} uiBackground={{ color: tint('#302442') }}>
          <UiEntity uiTransform={{ width: pct(hp / TOTAL_TAGS * 100), height: '100%' }}
            uiBackground={{ color: view.phase === 3 ? gold : pink }} />
        </UiEntity>
        {label(hp + ' / ' + TOTAL_TAGS + ' PRICE TAGS', 15, 23)}
      </UiEntity>}
      {inFight && <UiEntity uiTransform={{
        positionType: 'absolute', position: { bottom: 12, left: '23%', right: '23%' }, padding: 8,
        alignItems: 'center', flexDirection: 'column',
      }} uiBackground={{ color: shell }}>
        {label((view.practice ? 'PRACTICE SLOTS' : 'OUTFIT INTEGRITY') + '  ' +
          (view.items.length - view.stolen.length) + ' / ' + view.items.length, 21, 25, cyan)}
        <UiEntity uiTransform={{ width: '100%', flexDirection: 'row', justifyContent: 'center', height: 48 }}>
          {view.items.map((item) => {
            const lost = view.stolen.some(({ id }) => id === item.id)
            return <UiEntity key={item.id} uiBackground={{ color: tint(lost ? '#543248' : '#243746') }} uiTransform={{
              flexGrow: 1, flexBasis: 0, minWidth: 0, margin: { left: 3, right: 3 },
              height: 45, alignItems: 'center', flexDirection: 'column',
            }}>
              {label(view.practice ? item.name : tileNames[item.category], 16, 22)}
              {label(lost ? '× STOLEN' : '✓ SAFE', 14, 20, lost ? pink : cyan)}
            </UiEntity>
          })}
        </UiEntity>
        {view.tags > 0 && label(recoveryPrompt + '  ·  CLICK OR PRESS E', 16, 22)}
      </UiEntity>}
      {view.banner && <UiEntity uiTransform={{
        positionType: 'absolute', position: { top: inFight ? 145 : 30, left: '28%', right: '28%' },
        padding: 10, flexDirection: 'column',
      }} uiBackground={{ color: shell }}>
        {label(view.banner.title, 24, 46, tint(view.banner.color), 'wrap')}
        {label(view.banner.hint, 18, 25)}
      </UiEntity>}
      {!inFight && <UiEntity uiTransform={{
        positionType: 'absolute', position: { right: '4%', bottom: '9%' }, width: 480, maxWidth: '38%',
        padding: 16, flexDirection: 'column', alignItems: 'center',
      }} uiBackground={{ color: shell }}>
        {label(view.result ? (won ? 'DRIP RESTORED' : 'GAME OVER') : 'BRING YOUR DRIP.', 35, 49, won ? gold : pink)}
        {label(view.result ? (won ? 'Victory! Your outfit is restored.' : 'The Stylist won this round.')
          : 'Dodge THE STYLIST. Recover stolen price tags.', 19, 49, ink, 'wrap')}
        {view.result ? label(won ? 'TIME ' + timeLabel(view.result.elapsed) + '   SCORE ' + view.result.points
          + '   RANK ' + view.result.rank : 'Your original appearance has been restored.', 17, 42, ink, 'wrap')
          : <UiEntity uiTransform={{ width: '100%', flexDirection: 'column' }}>
            {label('Your outfit is your health.', 20, 26, cyan)}
            {label(SCENE_ONLY, 16, 44, ink, 'wrap')}
            {label(CLIENT_RECOMMENDED, 15, 34, ink, 'wrap')}
            {ready && action('START', actions.start, '#8C2556', 236)}
            {ready && label('OR PRESS E ON THE START PAD', 13, 20)}
            {helpOpen && <UiEntity uiBackground={{ color: tint('#282137') }} uiTransform={{
              width: '100%', padding: 8, margin: { top: 6 }, flexDirection: 'column', alignItems: 'center',
            }}>
              {label('HOW TO PLAY', 17, 24, cyan)}
              {label('Collect all ' + TOTAL_TAGS + ' tags before time runs out.', 16, 24)}
              {label('WASD move. Space jump.', 16, 24)}
              {label('Dodge, then click a cyan tag or press E nearby to win back stolen gear.', 16, 46, ink, 'wrap')}
              {action('CLOSE HOW TO PLAY', toggleHelp, '#443367')}
            </UiEntity>}
            {!helpOpen && <UiEntity uiTransform={{ width: '100%', alignItems: 'center' }}>
              {action('HOW TO PLAY', toggleHelp, '#282137')}
            </UiEntity>}
          </UiEntity>}
        {view.status && label(view.status, 16, 40, ink, 'wrap')}
        {ready && view.result && action(won ? 'PLAY AGAIN' : 'TRY AGAIN', actions.start)}
        {ready && view.result && label('PRESS E OR USE THE BUTTON', 13, 20)}
        {action('REDUCED EFFECTS ' + (view.reduced ? 'ON' : 'OFF'), actions.effects, '#282137')}
      </UiEntity>}
      {inFight && <UiEntity uiTransform={{ positionType: 'absolute', position: { bottom: 15, right: '4%' },
        alignItems: 'center', flexDirection: 'column', width: 246, padding: 6 }} uiBackground={{ color: shell }}>
        {label('WASD MOVE  ·  SPACE JUMP', 14, 22)}
        {label('CLICK TAG  ·  E NEARBY', 14, 22)}
        {action('RESET FIGHT', actions.reset, '#282137', 145)}
        {label('Esc frees the cursor', 12, 18)}
      </UiEntity>}
      {debugPanel(view.debug)}
    </UiEntity>
  }, { screenInset: 'device', virtualWidth: PROOF.virtualWidth, virtualHeight: PROOF.virtualHeight })
}
