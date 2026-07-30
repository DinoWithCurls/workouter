/**
 * What happens to this app at 200% system font size, and which controls are
 * allowed to say no.
 *
 * Android's font size setting goes to **2×** (Settings → Display → Font size,
 * largest step), and React Native applies it to every `Text` by default. That is
 * the correct default and the app keeps it. The problem is only ever the
 * container: a `Text` inside a box with a *fixed* height grows until it clips,
 * and this app is full of fixed heights because the design language is built on
 * painted 48dp targets with 3px borders.
 *
 * There are two honest answers, and which one applies is a property of the
 * control, not a matter of taste:
 *
 * 1. **Let it grow.** The box stops being `h-14` and becomes `min-h-14` plus
 *    padding: identical at 1×, taller past it. Every full-width text button in
 *    the app works this way — LOG SET, EXPORT, IMPORT, DELETE. Nothing depends
 *    on their exact height.
 *
 * 2. **Cap the multiplier.** Used only where the geometry *is* the control and
 *    growing would break it: the ± keys are painted at exactly 48dp because
 *    that is the minimum target (`hit-slop.ts`), and the rung labels sit in a
 *    fixed track above ticks whose heights encode current/marked/plain. A
 *    mis-hit here silently logs the wrong weight, which is worse than a glyph
 *    that stops growing.
 *
 * A cap is a real accessibility cost, so it is derived from the box rather than
 * picked, and only applied where the arithmetic says the text would actually
 * clip. Where it wouldn't — the sheet's ✕ has room for 2.2× — nothing is capped.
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

/*
 * The rung labels used to cap here too, at 1.45. They don't any more: the ladder's
 * track derives its own height from `fontScale` (see `rung-ladder.tsx`), so the
 * container gives instead of the type. That is the better trade wherever it is
 * available — a cap is only right when the box genuinely cannot move, which is true
 * of the keys below and was never really true of the track.
 */

/**
 * The circular `i` on the import screen: 40dp, 3px border, default `text-base`.
 * Derives to 1.7.
 */
export const ROUND_ICON_SCALE = maxFontScaleIn(40 - 3 * 2, 16);
