/**
 * Everything that changes per look except colour: fonts, corners, sizes and surface
 * treatments. Values are the prototype's (`SHAPE` and `palette()` in
 * `Workouter App.dc.html`), in dp.
 *
 * Surface treatments name a palette slot rather than a colour, so they follow the
 * scheme and Day colour's tint; `paint()` turns one into a colour string.
 */
import { type DayTint, type Look, type PaletteSlots, type Scheme, palette } from './palettes';

/**
 * Archivo's width axis, as the bundled cuts allow. Android can't set a variable
 * font's axes from React Native, so each width is a static cut made from the
 * variable font at exactly that width (see `assets/fonts/README.md`).
 */
export type Width = 100 | 80 | 65 | 62;

/** Font families as `app.json` registers them, and the weights bundled for each. */
export const BUNDLED_FONTS = {
  Archivo: [400, 500, 600, 700, 800],
  Archivo80: [600, 700, 800],
  Archivo65: [700, 800],
  Archivo62: [800],
  RethinkSans: [400, 500, 600, 700, 800],
  IBMPlexSans: [400, 500, 600, 700],
  IBMPlexMono: [400, 500, 600, 700],
} as const satisfies Record<string, readonly number[]>;
export type FontFamily = keyof typeof BUNDLED_FONTS;

/** The weights any bundled family has, as React Native spells them. */
type FontWeight = '400' | '500' | '600' | '700' | '800';

/** For text that is code, not words: a pasted plan, a path. The same in every look. */
export const MONO = { fontFamily: 'IBMPlexMono', fontWeight: '400' } as const satisfies {
  fontFamily: FontFamily;
  fontWeight: FontWeight;
};

/** `text` is every word; `num` is every number (loads, reps, times, positions). */
export type FontRole = 'text' | 'num';

const FAMILIES: Record<Look, Record<FontRole, FontFamily>> = {
  floor: { text: 'Archivo', num: 'Archivo' },
  day: { text: 'RethinkSans', num: 'RethinkSans' },
  ledger: { text: 'IBMPlexSans', num: 'IBMPlexMono' },
};

/**
 * The style for a run of text: the look's family for the role, at the width asked
 * for, and the nearest bundled weight. Only Floor has narrower cuts; the other looks
 * draw every width at 100%. A weight that isn't bundled snaps to the nearest one,
 * heavier on a tie (IBM Plex Mono stops at 700, so the spec's 800 draws at 700).
 */
export function font(
  look: Look,
  role: FontRole,
  weight: number,
  width: Width = 100,
): { fontFamily: FontFamily; fontWeight: FontWeight } {
  const base = FAMILIES[look][role];
  const fontFamily: FontFamily =
    base === 'Archivo' && width !== 100 ? (`Archivo${width}` as FontFamily) : base;
  const weights: readonly number[] = BUNDLED_FONTS[fontFamily];
  const nearest = weights.reduce((best, w) => {
    const d = Math.abs(w - weight);
    const bd = Math.abs(best - weight);
    return d < bd || (d === bd && w > best) ? w : best;
  });
  return { fontFamily, fontWeight: `${nearest}` as FontWeight };
}

/** A slot, `transparent`, or a literal colour the prototype writes outside the palette. */
export type Paint = keyof PaletteSlots | 'transparent' | `rgba(${string})`;

/** A token that differs between light and dark. */
type PerScheme<T> = { light: T; dark: T };

/** An edge drawn as a shadow: `0 y blur paint`. A blur of 0 is a hairline. */
export type Edge = { y: number; blur: number; paint: Paint };

type LookTokensDef = {
  /** Font widths per use. Only Floor is narrower than 100. */
  numW: Width;
  headW: Width;
  titleW: Width;
  loadW: Width;
  logW: Width;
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
  /** Day strip tile. `tileR: 'circle'` makes the tile as tall as it is wide. */
  tileW: number;
  tileH: number;
  tileR: number | 'circle';
  /** Padding inside the segmented-control track. */
  segPad: number;

  /** Unselected chip or segment. */
  offBg: Paint;
  /** Ledger outlines chips, fields and cards with an inset 1 dp `rule`. */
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
  /** Sheets. `sheetTop` is the hairline Ledger draws above the sheet. */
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

const LOOK_TOKENS: Record<Look, LookTokensDef> = {
  floor: {
    numW: 62,
    headW: 80,
    titleW: 65,
    loadW: 65,
    logW: 80,
    headFw: 700,
    titleFs: 46,
    titleFw: 800,
    bigFs: 80,
    loadFs: 30,
    r: 10,
    rL: 14,
    rBtn: 14,
    logH: 80,
    logFs: 26,
    logFw: 800,
    tileW: 46,
    tileH: 62,
    tileR: 10,
    segPad: 0,
    offBg: 'surface',
    chipBd: false,
    wheelBg: 'surface',
    listBg: 'transparent',
    listPad: [0, 0],
    sepLine: { width: 1, style: 'solid' },
    headRule: 0,
    diagBg: 'surface',
    panelBg: 'ground',
    panelShadow: {
      light: { y: -1, blur: 0, paint: 'rule' },
      dark: { y: -1, blur: 0, paint: 'rule' },
    },
    panelR: 0,
    sheetBg: 'surface',
    sheetR: 20,
    sheetTop: null,
    planBg: 'surface',
    fieldBg: 'surface',
    segWrap: 'transparent',
    navBg: 'ground',
    phaseCol: { light: 'ink', dark: 'action' },
    sigText: { light: 'ink', dark: 'action' },
    onBg: 'ink',
    onFg: 'ground',
    scrim: { light: 'rgba(0,0,0,0.35)', dark: 'rgba(0,0,0,0.6)' },
  },
  day: {
    numW: 100,
    headW: 100,
    titleW: 100,
    loadW: 100,
    logW: 100,
    headFw: 700,
    titleFs: 30,
    titleFw: 800,
    bigFs: 54,
    loadFs: 25,
    r: 18,
    rL: 28,
    rBtn: 28,
    logH: 72,
    logFs: 21,
    logFw: 700,
    tileW: 44,
    tileH: 44,
    tileR: 'circle',
    segPad: 4,
    offBg: 'transparent',
    chipBd: false,
    wheelBg: 'ground',
    listBg: 'surface',
    listPad: [6, 14],
    sepLine: null,
    headRule: 0,
    diagBg: 'surfaceStrong',
    panelBg: 'surface',
    panelShadow: {
      light: { y: -6, blur: 24, paint: 'rgba(28,35,51,0.07)' },
      dark: { y: -1, blur: 0, paint: 'rule' },
    },
    panelR: 28,
    sheetBg: 'surface',
    sheetR: 28,
    sheetTop: null,
    planBg: 'surface',
    fieldBg: 'surface',
    segWrap: 'surface',
    navBg: 'surface',
    phaseCol: { light: 'inkMuted', dark: 'inkMuted' },
    sigText: { light: 'action', dark: 'action' },
    onBg: 'action',
    onFg: 'actionInk',
    scrim: { light: 'rgba(20,25,40,0.35)', dark: 'rgba(0,0,0,0.6)' },
  },
  ledger: {
    numW: 100,
    headW: 100,
    titleW: 100,
    loadW: 100,
    logW: 100,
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
  },
};

/** A look's tokens with light/dark and the day tint already applied. */
export type LookTokens = Omit<LookTokensDef, 'panelShadow' | 'phaseCol' | 'sigText' | 'scrim'> & {
  panelShadow: Edge;
  phaseCol: Paint;
  sigText: Paint;
  scrim: Paint;
  /** Day titles and the back link on Logging: the day's hue in Day colour, else ink. */
  dayCol: Paint;
};

export function lookTokens(look: Look, scheme: Scheme, tint: DayTint = 'neutral'): LookTokens {
  const t = LOOK_TOKENS[look];
  return {
    ...t,
    panelShadow: t.panelShadow[scheme],
    phaseCol: t.phaseCol[scheme],
    sigText: t.sigText[scheme],
    scrim: t.scrim[scheme],
    dayCol: look === 'day' && tint !== 'neutral' ? 'action' : 'ink',
  };
}

/** A paint as a colour string React Native can use. */
export function paint(p: Paint, look: Look, scheme: Scheme, tint: DayTint = 'neutral'): string {
  if (p === 'transparent' || p.startsWith('rgba(')) return p;
  const triplet = palette(look, scheme, tint)[p as keyof PaletteSlots];
  return `rgb(${triplet.split(' ').join(', ')})`;
}

/** Below this window height the Logging controls shrink so the reading area keeps room. */
export const COMPACT_HEIGHT = 760;
/** Screen side padding, both sides together. */
const GUTTERS = 32;

/** The rules that change with the window (SPEC §7). Never hard-code the 412 dp design width. */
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

export function sizeTokens(look: Look, width: number, height: number): SizeTokens {
  const t = LOOK_TOKENS[look];
  const compact = height < COMPACT_HEIGHT;
  const content = width - GUTTERS;
  const stripGap = content < 330 ? 2 : 4;
  const tileW = Math.min(t.tileW, Math.floor((content - stripGap * 6) / 7));
  return {
    compact,
    stripGap,
    tileW,
    tileH: t.tileR === 'circle' ? tileW : t.tileH,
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

/** An edge token as a `boxShadow`. `color` resolves its paint in the current look. */
export const edgeShadow = (e: Edge, color: (p: Paint) => string) =>
  `0 ${e.y}px ${e.blur}px ${color(e.paint)}`;
