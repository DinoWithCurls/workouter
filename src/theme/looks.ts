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
  exerciseNameWeight: number;
  /** Tab screen titles ("Week 8", "History", "You"). */
  titleSize: number;
  /** Titles and section titles. */
  titleWeight: number;
  /** Wheel live value. */
  wheelValueSize: number;
  /** Load on list rows. */
  rowLoadSize: number;
  /** Small radius: tiles, beads, fields, small cards. */
  radius: number;
  /** Large radius: cards, wheels, list containers. */
  radiusLarge: number;
  /** Buttons, segmented controls, chips. */
  buttonRadius: number;
  /** Log set button. */
  logButtonHeight: number;
  logButtonSize: number;
  logButtonWeight: number;
  /** Day strip tile. */
  tileWidth: number;
  tileHeight: number;
  tileRadius: number;
  /** Padding inside the segmented-control track. */
  segmentPadding: number;

  /** Unselected chip or segment. */
  unselectedBg: Paint;
  /** Chips, fields and cards are outlined with an inset 1 dp `rule`. */
  chipOutline: boolean;
  wheelBg: Paint;
  listBg: Paint;
  /** `[vertical, horizontal]` padding of a list container. */
  listPadding: [number, number];
  /** Row divider, or none. */
  divider: { width: number; style: 'solid' | 'dashed' } | null;
  /** The 1.5 dp `ink` rule under titles and above lists; 0 for none. */
  titleRule: number;
  diagramBg: Paint;
  /** Logging's bottom panel. `panelRadius` is its top corners. */
  panelBg: Paint;
  panelShadow: PerScheme<Edge>;
  panelRadius: number;
  /** Sheets. `sheetTop` is the hairline drawn above the sheet. */
  sheetBg: Paint;
  sheetRadius: number;
  sheetTop: Edge | null;
  /** Planning line, constraint cards, the empty-day card. */
  planBg: Paint;
  fieldBg: Paint;
  /** Segmented track. */
  segmentTrack: Paint;
  navBg: Paint;
  /** The phase after the week title ("build"). */
  phaseColor: PerScheme<Paint>;
  /** Text links in the action colour. */
  linkText: PerScheme<Paint>;
  /** Selected segment or chip. */
  selectedBg: Paint;
  selectedFg: Paint;
  /** Behind a sheet. */
  scrim: PerScheme<Paint>;
};

const TOKENS: LookTokensDef = {
  exerciseNameWeight: 600,
  titleSize: 32,
  titleWeight: 600,
  wheelValueSize: 54,
  rowLoadSize: 23,
  radius: 4,
  radiusLarge: 4,
  buttonRadius: 4,
  logButtonHeight: 64,
  logButtonSize: 19,
  logButtonWeight: 600,
  tileWidth: 46,
  tileHeight: 56,
  tileRadius: 3,
  segmentPadding: 0,
  unselectedBg: 'transparent',
  chipOutline: true,
  wheelBg: 'transparent',
  listBg: 'transparent',
  listPadding: [0, 0],
  divider: { width: 1, style: 'dashed' },
  titleRule: 1.5,
  diagramBg: 'transparent',
  panelBg: 'ground',
  panelShadow: {
    light: { y: -1.5, blur: 0, paint: 'ink' },
    dark: { y: -1.5, blur: 0, paint: 'ink' },
  },
  panelRadius: 0,
  sheetBg: 'ground',
  sheetRadius: 0,
  sheetTop: { y: -1.5, blur: 0, paint: 'ink' },
  planBg: 'transparent',
  fieldBg: 'transparent',
  segmentTrack: 'transparent',
  navBg: 'ground',
  phaseColor: { light: 'inkMuted', dark: 'inkMuted' },
  linkText: { light: 'ink', dark: 'ink' },
  selectedBg: 'ink',
  selectedFg: 'ground',
  scrim: { light: 'rgba(27,26,23,0.35)', dark: 'rgba(0,0,0,0.6)' },
};

/** The tokens with light/dark and the day's ink already applied. */
export type LookTokens = Omit<LookTokensDef, 'panelShadow' | 'phaseColor' | 'linkText' | 'scrim'> & {
  panelShadow: Edge;
  phaseColor: Paint;
  linkText: Paint;
  scrim: Paint;
  /** Day titles and the back link on Logging: the day's ink, else ink. */
  dayColor: Paint;
};

export function lookTokens(scheme: Scheme, tint: DayTint = 'neutral'): LookTokens {
  const t = TOKENS;
  return {
    ...t,
    panelShadow: t.panelShadow[scheme],
    phaseColor: t.phaseColor[scheme],
    linkText: t.linkText[scheme],
    scrim: t.scrim[scheme],
    dayColor: tint !== 'neutral' ? 'action' : 'ink',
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
  tileWidth: number;
  tileHeight: number;
  wheelValueSize: number;
  wheelButtonHeight: number;
  wheelMiddleHeight: number;
  wheelNumberSize: number;
  logButtonHeight: number;
};

export function sizeTokens(width: number, height: number): SizeTokens {
  const t = TOKENS;
  const compact = height < COMPACT_HEIGHT;
  const content = width - GUTTERS;
  const stripGap = content < 330 ? 2 : 4;
  const tileWidth = Math.min(t.tileWidth, Math.floor((content - stripGap * 6) / 7));
  return {
    compact,
    stripGap,
    tileWidth,
    tileHeight: t.tileHeight,
    wheelValueSize: compact ? Math.round(t.wheelValueSize * 0.8) : t.wheelValueSize,
    wheelButtonHeight: compact ? 36 : 44,
    wheelMiddleHeight: compact ? 60 : 76,
    wheelNumberSize: compact ? 18 : 21,
    logButtonHeight: compact ? t.logButtonHeight - 12 : t.logButtonHeight,
  };
}

/** The row divider as a bottom border, or none. `rule` is the resolved `rule` colour. */
export function dividerStyle(t: LookTokens, rule: string) {
  if (!t.divider) return {};
  return { borderBottomWidth: t.divider.width, borderBottomColor: rule, borderStyle: t.divider.style };
}

/** An edge token as a `boxShadow`. `color` resolves its paint. */
export const edgeShadow = (e: Edge, color: (p: Paint) => string) =>
  `0 ${e.y}px ${e.blur}px ${color(e.paint)}`;
