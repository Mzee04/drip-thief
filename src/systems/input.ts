import { InputAction, inputSystem, PointerEventType } from '@dcl/sdk/ecs'

export const KEY_MAP = {
  confirm: InputAction.IA_PRIMARY, // E, also skips the intro when it is playing.
  priceTag: InputAction.IA_POINTER, // Left mouse button targets a price tag.
  debugReset: InputAction.IA_SECONDARY, // F, preview debug builds only.
  debugOutfit: InputAction.IA_ACTION_3, // 1, preview debug builds only.
} as const

export function pressed(action: InputAction) {
  return inputSystem.isTriggered(action, PointerEventType.PET_DOWN)
}
