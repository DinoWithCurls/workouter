/**
 * The palette: Ledger, paper and ink, in two schemes, with one ink per day type.
 *
 * Colour is data. Components never write a hex; they use semantic Tailwind names
 * (`bg-ground`, `text-ink-muted`, `bg-action`) that resolve to CSS variables set at
 * runtime from this file, which is what lets light and dark be switched.
 *
 * Values are `R G B` triplets, space-separated and without `rgb()`, so Tailwind can
 * apply its own alpha via `rgb(var(--x) / <alpha-value>)`.
 */

export type Scheme = 'light' | 'dark';

/** What the lifter picks in Settings. 'system' follows the phone. */
export const SCHEME_PREFERENCES = ['system', 'light', 'dark'] as const;
export type SchemePreference = (typeof SCHEME_PREFERENCES)[number];

/** The day type on screen; it picks the ink. */
export type DayTint = 'neutral' | 'push' | 'pull' | 'legs';

export type PaletteSlots = {
  /** Screen background. */
  ground: string;
  /** Cards, sheets, wheels, fields. */
  surface: string;
  /** Logged-set beads, pressed chips, the "planned sets done" Log button. */
  surfaceStrong: string;
  /** Text, icons, outlines. */
  ink: string;
  /** Secondary text, labels, inactive tabs. */
  inkMuted: string;
  /** Disabled, rest day, the wheel arrows. Never body text. */
  inkFaint: string;
  /** Dividers, empty bead outlines, progress tracks. */
  rule: string;
  /** The one thing to press: Log set, Resume, primary buttons. Also the live set. */
  action: string;
  /** Text on `action`. */
  actionInk: string;
  /** Anything that differs from the plan: a changed load, off-plan, a failure. */
  changed: string;
  /** The coach's notes and the first-run body text. */
  note: string;
  /** Equipment strokes in movement diagrams (the body is drawn in `ink`). */
  diagramGear: string;
};

/** The slots a day's ink replaces; everything else is the same on every day. */
type Ink = Pick<PaletteSlots, 'action' | 'actionInk' | 'diagramGear'>;

/** The slots no day's ink touches. */
const LEDGER: Record<Scheme, Omit<PaletteSlots, keyof Ink>> = {
  light: {
    ground: '244 241 233',
    surface: '235 230 218',
    surfaceStrong: '224 217 201',
    ink: '27 26 23',
    inkMuted: '100 95 85',
    inkFaint: '163 157 143',
    rule: '214 207 192',
    changed: '150 86 0',
    note: '27 26 23',
  },
  dark: {
    ground: '23 22 19',
    surface: '34 32 28',
    surfaceStrong: '46 43 38',
    ink: '236 231 220',
    inkMuted: '162 155 141',
    inkFaint: '108 102 91',
    rule: '56 53 47',
    changed: '240 170 99',
    note: '236 231 220',
  },
};

/** One ink per day type; `neutral` (outside a day) is plain ink. */
const INKS: Record<Scheme, Record<DayTint, Ink>> = {
  light: {
    neutral: { action: '27 26 23', actionInk: '244 241 233', diagramGear: '139 132 117' },
    push: { action: '166 52 36', actionInk: '244 241 233', diagramGear: '166 52 36' },
    pull: { action: '36 72 150', actionInk: '244 241 233', diagramGear: '36 72 150' },
    legs: { action: '30 106 62', actionInk: '244 241 233', diagramGear: '30 106 62' },
  },
  dark: {
    neutral: { action: '236 231 220', actionInk: '23 22 19', diagramGear: '143 135 120' },
    push: { action: '236 140 116', actionInk: '23 22 19', diagramGear: '236 140 116' },
    pull: { action: '140 172 236', actionInk: '23 22 19', diagramGear: '140 172 236' },
    legs: { action: '126 196 146', actionInk: '23 22 19', diagramGear: '126 196 146' },
  },
};

/** The base palette for a scheme with the day's ink laid over it. */
export function palette(scheme: Scheme, tint: DayTint = 'neutral'): PaletteSlots {
  return { ...LEDGER[scheme], ...INKS[scheme][tint] };
}

/** CSS variable name for a slot, e.g. `actionInk` → `--action-ink`. */
export const cssVarName = (slot: keyof PaletteSlots): string =>
  `--${slot.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`;

/** A palette as the `{ '--ground': '244 241 233', ... }` map NativeWind's `vars()` wants. */
export function paletteVars(
  scheme: Scheme,
  tint: DayTint = 'neutral',
): Record<string, string> {
  const p = palette(scheme, tint);
  return Object.fromEntries(
    (Object.keys(p) as (keyof PaletteSlots)[]).map((slot) => [cssVarName(slot), p[slot]]),
  );
}
