export function timeLabel(seconds: number) {
  const whole = Math.max(0, Math.ceil(seconds))
  const minutes = Math.floor(whole / 60)
  return minutes + ':' + String(whole % 60).padStart(2, '0')
}
