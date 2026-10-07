import AsyncStorage from '@react-native-async-storage/async-storage';
import { vars } from 'nativewind';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Appearance, View, useColorScheme, useWindowDimensions } from 'react-native';

import {
  type FontRole,
  type LookTokens,
  type Paint,
  type SizeTokens,
  type Width,
  font,
  lookTokens,
  paint,
  sizeTokens,
} from './looks';
import {
  type DayTint,
  LOOKS,
  type Look,
  SCHEME_PREFERENCES,
  type Scheme,
  type SchemePreference,
  paletteVars,
} from './palettes';

const LOOK_KEY = 'workouter.look';
const SCHEME_KEY = 'workouter.scheme';

const DEFAULT_LOOK: Look = 'floor';
const DEFAULT_SCHEME_PREFERENCE: SchemePreference = 'system';

const isLook = (v: string | null): v is Look => v !== null && (LOOKS as readonly string[]).includes(v);
const isSchemePreference = (v: string | null): v is SchemePreference =>
  v !== null && (SCHEME_PREFERENCES as readonly string[]).includes(v);

type LookContext = {
  look: Look;
  schemePreference: SchemePreference;
  /** The scheme actually drawn: the preference, or the phone's when it is 'system'. */
  scheme: Scheme;
  /** The day type on screen; only Day colour draws it. */
  tint: DayTint;
  tokens: LookTokens;
  size: SizeTokens;
  setLook: (next: Look) => void;
  setSchemePreference: (next: SchemePreference) => void;
  setTint: (next: DayTint) => void;
  /** A slot or paint as a colour string, for native views and style props. */
  color: (p: Paint) => string;
  /** The look's font for a role, weight and width. */
  font: (role: FontRole, weight: number, width?: Width) => ReturnType<typeof font>;
  /** False until the stored choices have been read. */
  ready: boolean;
};

const Ctx = createContext<LookContext | null>(null);

/**
 * Holds the look and the light/dark choice, and paints the palette onto the tree as
 * CSS variables.
 *
 * A forced light or dark is also handed to the phone (`Appearance.setColorScheme`), so
 * the native tab bar and system bars switch with the app; 'system' hands control back.
 *
 * `ready` exists because the stored choices arrive asynchronously; rendering the
 * default first would flash the wrong colours, so the caller holds the splash until
 * it is true.
 */
export function LookProvider({ children }: { children: React.ReactNode }) {
  const phone: Scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const { width, height } = useWindowDimensions();
  const [look, setLookState] = useState<Look>(DEFAULT_LOOK);
  const [schemePreference, setPreferenceState] =
    useState<SchemePreference>(DEFAULT_SCHEME_PREFERENCE);
  const [tint, setTint] = useState<DayTint>('neutral');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      // A read failure is not worth blocking launch; the defaults are a good app.
      const [storedLook, storedScheme] = await Promise.all([
        AsyncStorage.getItem(LOOK_KEY).catch(() => null),
        AsyncStorage.getItem(SCHEME_KEY).catch(() => null),
      ]);
      if (cancelled) return;
      if (isLook(storedLook)) setLookState(storedLook);
      if (isSchemePreference(storedScheme)) setPreferenceState(storedScheme);
      setReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    Appearance.setColorScheme(schemePreference === 'system' ? 'unspecified' : schemePreference);
  }, [schemePreference]);

  // Both setters are optimistic so a pick feels instant; if the write fails the choice
  // just does not survive a restart.
  const setLook = useCallback((next: Look) => {
    setLookState(next);
    AsyncStorage.setItem(LOOK_KEY, next).catch(() => {});
  }, []);

  const setSchemePreference = useCallback((next: SchemePreference) => {
    setPreferenceState(next);
    AsyncStorage.setItem(SCHEME_KEY, next).catch(() => {});
  }, []);

  const scheme: Scheme = schemePreference === 'system' ? phone : schemePreference;

  const value = useMemo<LookContext>(
    () => ({
      look,
      schemePreference,
      scheme,
      tint,
      tokens: lookTokens(look, scheme, tint),
      size: sizeTokens(look, width, height),
      setLook,
      setSchemePreference,
      setTint,
      color: (p) => paint(p, look, scheme, tint),
      font: (role, weight, w) => font(look, role, weight, w),
      ready,
    }),
    [look, schemePreference, scheme, tint, width, height, setLook, setSchemePreference, ready],
  );

  return (
    <Ctx.Provider value={value}>
      <View style={vars(paletteVars(look, scheme, tint))} className="flex-1">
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
