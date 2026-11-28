import { Color4 } from '@dcl/sdk/math'
import ReactEcs, { Label, UiEntity } from '@dcl/sdk/react-ecs'

export function debugPanel(rows: readonly string[]) {
  if (rows.length === 0) return null
  return <UiEntity uiTransform={{
    positionType: 'absolute', position: { top: 169, left: 62 }, width: 530,
    padding: 7, flexDirection: 'column',
  }} uiBackground={{ color: Color4.create(0.07, 0.05, 0.10, 0.94) }}>
    {rows.map((row) => <Label key={row} value={row} fontSize={11} textAlign="middle-left"
      uiTransform={{ width: '100%', height: 20 }} />)}
  </UiEntity>
}
