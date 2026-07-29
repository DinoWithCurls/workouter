/**
 * Why `hitSlop` exists in this app, and what the numbers should be.
 *
 * Android's minimum touch target is **48dp** (iOS asks 44pt). `hitSlop` grows a
 * `Pressable`'s touch area past its painted bounds *without* changing layout —
 * which is the only way to hit that minimum for a control that has to stay
 * visually small: a ✕ on a receipt chip, a text link under the cues. Padding
 * would work too, but padding moves everything around it.
 *
 * `rung-ladder.tsx` already stated the rule — "48dp: the minimum target that
 * survives being tapped mid-set with tired hands" — but nothing applied it. The
 * nine call sites used 6, 8 and 10, chosen by eye, and they were wrong in both
 * directions: the two controls already painted at 48dp were padded further, and
 * the bare-text rows, which are ~20dp tall, got 8 and stayed under 40dp.
 *
 * So the value is derived, not picked.
 */

/** Android's minimum touch target. The number every control has to reach. */
export const MIN_TARGET_DP = 48;

/**
 * Slop to add on each side so a control painted at `paintedDp` reaches 48dp.
 * Zero when it already does — a control at the minimum does not need help, and
 * slop past it just steals taps from whatever sits next to it.
 */
export const hitSlopTo = (paintedDp: number) =>
  Math.max(0, Math.round((MIN_TARGET_DP - paintedDp) / 2));

/**
 * A `Pressable` wrapped straight around a `Text` with no padding: one line of
 * `text-sm`, about 20dp. The most common under-sized target in the app, and the
 * one the old value of 8 left worst off.
 */
export const TEXT_ROW_SLOP = hitSlopTo(20);
