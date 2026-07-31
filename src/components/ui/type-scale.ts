/**
 * Caps on system font scaling, for the few controls whose box cannot move.
 *
 * The app's default is to let text grow: fixed heights are `min-h-*` plus padding,
 * so a button gets taller instead of clipping. A cap is the exception, for controls
 * where the geometry *is* the control — a ± key painted at exactly the 48dp minimum
 * target (`hit-slop.ts`), a circle that would stop being one.
 *
 * A cap is a real accessibility cost, so it is derived from the box rather than
 * picked. The argument for which controls get one is in `docs/decisions.md`,
 * 2026-07-30.
 */

/** The largest multiplier Android's font size setting can produce. */
export const MAX_SYSTEM_FONT_SCALE = 2;

/**
 * RN's default line box, as a multiple of font size, when no `lineHeight` is
 * set — roughly 1.17 for Roboto. Rounded *up*, so a derived cap errs small and
 * never lets the text reach the edge. Tailwind's `leading-none` sets the line
 * box to exactly 1, so pass `1` for text that carries it.
 */
export const DEFAULT_LINE_BOX = 1.25;

/**
 * The largest font multiplier whose line box still fits in `availableDp`.
 *
 * Returns `undefined` when that is 2× or more — meaning the box already
 * survives the largest setting the OS offers, and capping it would take away
 * something the user asked for and get nothing back.
 *
 * `availableDp` is the *content* height: subtract the borders, and subtract any
 * sibling the text shares the box with.
 */
export const maxFontScaleIn = (
  availableDp: number,
  fontPx: number,
  lineBox: number = DEFAULT_LINE_BOX,
): number | undefined => {
  const cap = availableDp / (fontPx * lineBox);
  if (cap >= MAX_SYSTEM_FONT_SCALE) return undefined;
  return Math.floor(cap * 100) / 100;
};

/**
 * A ± key: painted at 48dp with a 3px border, holding a `text-2xl` glyph with
 * `leading-none`. Shared by the ladder and the reps stepper, which are the same
 * control twice. Derives to 1.75.
 */
export const KEY_GLYPH_SCALE = maxFontScaleIn(48 - 3 * 2, 24, 1);

/**
 * The circular `i` on the import screen: 40dp, 3px border, default `text-base`.
 * Derives to 1.7.
 */
export const ROUND_ICON_SCALE = maxFontScaleIn(40 - 3 * 2, 16);
