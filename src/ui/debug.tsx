import { Color4 } from '@dcl/sdk/math'
import ReactEcs, { Button, Label, ReactEcsRenderer, UiEntity } from '@dcl/sdk/react-ecs'
import { PROOF } from '../config'
import { CLIENT_REQUIRED } from './tutorial'

export type OutfitRow = { urn: string; visible?: boolean; state: string }
type ProofPanel = {
  status: string; action: string; rows: OutfitRow[]; button: string; canStart: boolean; showDebug: boolean
}

const PANEL_WIDTH = 570
const PANEL_PADDING = 14
const CONTENT_WIDTH = PANEL_WIDTH - PANEL_PADDING * 2
const INK = Color4.create(0.93, 0.92, 0.97, 1)
const ACCENT = Color4.create(1, 0.71, 0.83, 1)
const PANEL = Color4.create(0.07, 0.05, 0.09, 0.92)

function line(value: string, height: number, fontSize: number, color = INK) {
  return <Label
    value={value}
    color={color}
    fontSize={fontSize}
    textAlign="middle-left"
    textWrap="wrap"
    uiTransform={{ width: CONTENT_WIDTH, height, flexShrink: 0 }}
  />
}

export function setupUi(panel: ProofPanel, actions: { start(): void; returnItem(): void }) {
  ReactEcsRenderer.setUiRenderer(() => (
    <UiEntity uiTransform={{ width: '100%', height: '100%' }}>
      <UiEntity
        uiTransform={{
          positionType: 'absolute',
          position: { left: 64, top: 180 },
          width: PANEL_WIDTH,
          height: PANEL_PADDING * 2 + 195 + (panel.showDebug ? panel.rows.length * 40 : 0) + (panel.action ? 46 : 0),
          padding: PANEL_PADDING,
          flexDirection: 'column',
          alignItems: 'flex-start',
        }}
        uiBackground={{ color: PANEL }}
      >
        {line('DRIP THIEF · Outfit swap proof', 30, 23, ACCENT)}
        {line('V Third person    E Transfer one item', 27, 17)}
        {line(CLIENT_REQUIRED, 25, 15)}
        {line(panel.status, 38, 16, ACCENT)}
        <UiEntity uiTransform={{ height: 42, flexDirection: 'row' }}>
          {panel.canStart && <Button value={panel.button} onMouseDown={actions.start} uiTransform={{ width: 160, height: 38 }} />}
          {panel.button === 'END TEST' && <Button value="RECOVER LAST" onMouseDown={actions.returnItem} uiTransform={{ width: 180, height: 38, margin: { left: 10 } }} />}
        </UiEntity>
        {panel.action && line(panel.action, 46, 16, ACCENT)}
        {panel.showDebug && panel.rows.map(({ urn, visible, state }) => (
          <UiEntity key={urn} uiTransform={{ width: CONTENT_WIDTH, height: 40, flexShrink: 0 }}>
            {line(`visible=${String(visible)}  ${state}\n${urn}`, 40, 13)}
          </UiEntity>
        ))}
      </UiEntity>
    </UiEntity>
  ), { virtualWidth: PROOF.virtualWidth, virtualHeight: PROOF.virtualHeight })
}
