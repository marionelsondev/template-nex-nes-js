/** A short tap in the hand, together with what the screen shows. Only Android has it. */
export function haptic(ms = 10): void {
  try {
    navigator.vibrate?.(ms);
  } catch {
    // The browser may refuse it before the first touch.
  }
}
