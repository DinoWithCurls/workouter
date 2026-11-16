/**
 * Everything but colour: fonts, corners, sizes and surface treatments. Sizes are in dp.
 *
 * Surface treatments name a palette slot rather than a colour, so they follow the
 * scheme and the day's ink; `paint()` turns one into a colour string.
 */
import { type DayTint, type PaletteSlots, type Scheme, palette } from './palettes';

/** Font families as `app.json` registers them, and the weights bundled for each. */
export const BUNDLED_FONTS = {
  IBMPlexSans: [400, 500, 600, 700],
  IBMPlexMono: [400, 500, 600, 700],
} as const satisfies Record<string, readonly number[]>;
type FontFamily = keyof typeof BUNDLED_FONTS;

/** The weights any bundled family has, as React Native spells them. */
type FontWeight = '400' | '500' | '600' | '700';

/** For text that is code, not words: a pasted plan, a path. */
export const MONO = { fontFamily: 'IBMPlexMono', fontWeight: '400' } as const satisfies {
  fontFamily: FontFamily;
  fontWeight: FontWeight;
};

/** `text` is every word; `num` is every number (loads, reps, times, positions). */
export type FontRole = 'text' | 'num';

const FAMILIES: Record<FontRole, FontFamily> = { text: 'IBMPlexSans', num: 'IBMPlexMono' };

/**
 * The style for a run of text: the family for the role and the nearest bundled weight.
 * A weight that isn't bundled snaps to the nearest one, heavier on a tie (IBM Plex
 * Mono stops at 700, so a weight of 800 draws at 700).
 */
export function font(
  role: FontRole,
  weight: number,
): { fontFamily: FontFamily; fontWeight: FontWeight } {
  const fontFamily = FAMILIES[role];
  const weights: readonly number[] = BUNDLED_FONTS[fontFamily];
  const nearest = weights.reduce((best, w) => {
    const d = Math.abs(w - weight);
    const bd = Math.abs(best - weight);
    return d < bd || (d === bd && w > best) ? w : best;
  });
  return { fontFamily, fontWeight: `${nearest}` as FontWeight };
}

/** A slot, `transparent`, or a literal colour outside the palette. */
export type Paint = keyof PaletteSlots | 'transparent' | `rgba(${string})`;

/** A token that differs between light and dark. */
type PerScheme<T> = { light: T; dark: T };

/** An edge drawn as a shadow: `0 y blur paint`. A blur of 0 is a hairline. */
export type Edge = { y: number; blur: number; paint: Paint };

type LookTokensDef = {
  /** Exercise name on Logging. */
  headFw: number;
  /** Tab screen titles ("Week 8", "History", "You"). */
  titleFs: number;
  /** Titles and section titles. */
  titleFw: number;
  /** Wheel live value. */
  bigFs: number;
  /** Load on list rows. */
  loadFs: number;
  /** Small radius: tiles, beads, fields, small cards. */
  r: number;
  /** Large radius: cards, wheels, list containers. */
  rL: number;
  /** Buttons, segmented controls, chips. */
  rBtn: number;
  /** Log set button. */
  logH: number;
  logFs: number;
  logFw: number;
  /** Day strip tile. */
  tileW: number;
  tileH: number;
  tileR: number;
  /** Padding inside the segmented-control track. */
  segPad: number;

  /** Unselected chip or segment. */
  offBg: Paint;
  /** Chips, fields and cards are outlined with an inset 1 dp `rule`. */
  chipBd: boolean;
  wheelBg: Paint;
  listBg: Paint;
  /** `[vertical, horizontal]` padding of a list container. */
  listPad: [number, number];
  /** Row divider, or none. */
  sepLine: { width: number; style: 'solid' | 'dashed' } | null;
  /** The 1.5 dp `ink` rule under titles and above lists; 0 for none. */
  headRule: number;
  diagBg: Paint;
  /** Logging's bottom panel. `panelR` is its top corners. */
  panelBg: Paint;
  panelShadow: PerScheme<Edge>;
  panelR: number;
  /** Sheets. `sheetTop` is the hairline drawn above the sheet. */
  sheetBg: Paint;
  sheetR: number;
  sheetTop: Edge | null;
  /** Planning line, constraint cards, the empty-day card. */
  planBg: Paint;
  fieldBg: Paint;
  /** Segmented track. */
  segWrap: Paint;
  navBg: Paint;
  /** The phase after the week title ("build"). */
  phaseCol: PerScheme<Paint>;
  /** Text links in the action colour. */
  sigText: PerScheme<Paint>;
  /** Selected segment or chip. */
  onBg: Paint;
  onFg: Paint;
  /** Behind a sheet. */
  scrim: PerScheme<Paint>;
};

const TOKENS: LookTokensDef = {
  headFw: 600,
  titleFs: 32,
  titleFw: 600,
  bigFs: 54,
  loadFs: 23,
  r: 4,
  rL: 4,
  rBtn: 4,
  logH: 64,
  logFs: 19,
  logFw: 600,
  tileW: 46,
  tileH: 56,
  tileR: 3,
  segPad: 0,
  offBg: 'transparent',
  chipBd: true,
  wheelBg: 'transparent',
  listBg: 'transparent',
  listPad: [0, 0],
  sepLine: { width: 1, style: 'dashed' },
  headRule: 1.5,
  diagBg: 'transparent',
  panelBg: 'ground',
  panelShadow: {
    light: { y: -1.5, blur: 0, paint: 'ink' },
    dark: { y: -1.5, blur: 0, paint: 'ink' },
  },
  panelR: 0,
  sheetBg: 'ground',
  sheetR: 0,
  sheetTop: { y: -1.5, blur: 0, paint: 'ink' },
  planBg: 'transparent',
  fieldBg: 'transparent',
  segWrap: 'transparent',
  navBg: 'ground',
  phaseCol: { light: 'inkMuted', dark: 'inkMuted' },
  sigText: { light: 'ink', dark: 'ink' },
  onBg: 'ink',
  onFg: 'ground',
  scrim: { light: 'rgba(27,26,23,0.35)', dark: 'rgba(0,0,0,0.6)' },
};

/** The tokens with light/dark and the day's ink already applied. */
export type LookTokens = Omit<LookTokensDef, 'panelShadow' | 'phaseCol' | 'sigText' | 'scrim'> & {
  panelShadow: Edge;
  phaseCol: Paint;
  sigText: Paint;
  scrim: Paint;
  /** Day titles and the back link on Logging: the day's ink, else ink. */
  dayCol: Paint;
};

export function lookTokens(scheme: Scheme, tint: DayTint = 'neutral'): LookTokens {
  const t = TOKENS;
  return {
    ...t,
    panelShadow: t.panelShadow[scheme],
    phaseCol: t.phaseCol[scheme],
    sigText: t.sigText[scheme],
    scrim: t.scrim[scheme],
    dayCol: tint !== 'neutral' ? 'action' : 'ink',
  };
}

/** A paint as a colour string React Native can use. */
export function paint(p: Paint, scheme: Scheme, tint: DayTint = 'neutral'): string {
  if (p === 'transparent' || p.startsWith('rgba(')) return p;
  const triplet = palette(scheme, tint)[p as keyof PaletteSlots];
  return `rgb(${triplet.split(' ').join(', ')})`;
}

/** Below this window height the Logging controls shrink so the reading area keeps room. */
const COMPACT_HEIGHT = 760;
/** Screen side padding, both sides together. */
const GUTTERS = 32;

/** The rules that change with the window. Never hard-code the 412 dp design width. */
export type SizeTokens = {
  compact: boolean;
  /** Day strip gap and tile size: seven tiles always fit across. */
  stripGap: number;
  tileW: number;
  tileH: number;
  bigFs: number;
  wheelBtnH: number;
  wheelMidH: number;
  wheelNbFs: number;
  logH: number;
};

export function sizeTokens(width: number, height: number): SizeTokens {
  const t = TOKENS;
  const compact = height < COMPACT_HEIGHT;
  const content = width - GUTTERS;
  const stripGap = content < 330 ? 2 : 4;
  const tileW = Math.min(t.tileW, Math.floor((content - stripGap * 6) / 7));
  return {
    compact,
    stripGap,
    tileW,
    tileH: t.tileH,
    bigFs: compact ? Math.round(t.bigFs * 0.8) : t.bigFs,
    wheelBtnH: compact ? 36 : 44,
    wheelMidH: compact ? 60 : 76,
    wheelNbFs: compact ? 18 : 21,
    logH: compact ? t.logH - 12 : t.logH,
  };
}

/** The row divider as a bottom border, or none. `rule` is the resolved `rule` colour. */
export function sepLineStyle(t: LookTokens, rule: string) {
  if (!t.sepLine) return {};
  return { borderBottomWidth: t.sepLine.width, borderBottomColor: rule, borderStyle: t.sepLine.style };
}

/** An edge token as a `boxShadow`. `color` resolves its paint. */
export const edgeShadow = (e: Edge, color: (p: Paint) => string) =>
  `0 ${e.y}px ${e.blur}px ${color(e.paint)}`;
