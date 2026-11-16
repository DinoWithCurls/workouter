import { vars } from 'nativewind';
import { createContext, useContext, useMemo } from 'react';
import { View, useColorScheme, useWindowDimensions } from 'react-native';

import {
  type FontRole,
  type LookTokens,
  type Paint,
  type SizeTokens,
  font,
  lookTokens,
  paint,
  sizeTokens,
} from './looks';
import { type DayTint, type Scheme, paletteVars } from './palettes';

type LookContext = {
  /** The phone's light or dark. */
  scheme: Scheme;
  /** The day type drawn here; it picks the ink. Set by `TintScope`. */
  tint: DayTint;
  tokens: LookTokens;
  size: SizeTokens;
  /** A slot or paint as a colour string, for native views and style props. */
  color: (p: Paint) => string;
  font: (role: FontRole, weight: number) => ReturnType<typeof font>;
};

const Ctx = createContext<LookContext | null>(null);

/**
 * Paints the palette onto the tree as CSS variables, in the phone's light or dark.
 * The app offers no choice of its own: it follows the phone's setting, and switches
 * when the phone does.
 */
export function LookProvider({ children }: { children: React.ReactNode }) {
  const scheme: Scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const { width, height } = useWindowDimensions();
  const tint: DayTint = 'neutral';

  const value = useMemo<LookContext>(
    () => ({
      scheme,
      tint,
      tokens: lookTokens(scheme, tint),
      size: sizeTokens(width, height),
      color: (p) => paint(p, scheme, tint),
      font: (role, weight) => font(role, weight),
    }),
    [scheme, width, height],
  );

  return (
    <Ctx.Provider value={value}>
      <View style={vars(paletteVars(scheme, tint))} className="flex-1">
        {children}
      </View>
    </Ctx.Provider>
  );
}

/**
 * Draws its children in a day's ink. Scoped to the screen that shows the day, so
 * nothing outside it changes colour, even mid-transition as that screen comes or goes.
 */
export function TintScope({ tint, children }: { tint: DayTint; children: React.ReactNode }) {
  const parent = useLook();
  const { scheme } = parent;
  const value = useMemo<LookContext>(
    () => ({
      ...parent,
      tint,
      tokens: lookTokens(scheme, tint),
      color: (p) => paint(p, scheme, tint),
    }),
    [parent, scheme, tint],
  );
  return (
    <Ctx.Provider value={value}>
      <View style={vars(paletteVars(scheme, tint))} className="flex-1">
        {children}
      </View>
    </Ctx.Provider>
  );
}

export function useLook(): LookContext {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useLook must be used inside a LookProvider');
  return ctx;
}
