/**
 * Why `hitSlop` is used and what the numbers should be.
 *
 * Android's minimum touch target is 48dp (iOS asks 44pt). `hitSlop` grows a
 * `Pressable`'s touch area past its painted bounds without changing layout, which is
 * how a control that must stay visually small (a ✕ on a chip, a text link) reaches
 * that minimum; padding would move everything around it. The slop is derived from the
 * painted size rather than picked by eye.
 */

/** Android's minimum touch target. The number every control has to reach. */
const MIN_TARGET_DP = 48;

/**
 * Slop to add on each side so a control painted at `paintedDp` reaches 48dp.
 * Zero when it already does — a control at the minimum does not need help, and
 * slop past it just steals taps from whatever sits next to it.
 */
export const hitSlopTo = (paintedDp: number) =>
  Math.max(0, Math.round((MIN_TARGET_DP - paintedDp) / 2));

/**
 * A `Pressable` wrapped straight around a `Text` with no padding: one line of
 * `text-sm`, about 20dp. The most common under-sized target in the app.
 */
export const TEXT_ROW_SLOP = hitSlopTo(20);
