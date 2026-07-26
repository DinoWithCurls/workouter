import AsyncStorage from '@react-native-async-storage/async-storage';
import { vars } from 'nativewind';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { View, useColorScheme } from 'react-native';

import {
  COLOURWAYS,
  type Colourway,
  type Scheme,
  paletteVars,
} from './palettes';

const STORAGE_KEY = 'workouter.colourway';

/**
 * Court is the default because its ground is a hue rather than a brightness, so
 * a first launch looks the same at 7am and 9pm. Chalk is the quieter opt-out.
 */
const DEFAULT_COLOURWAY: Colourway = 'court';

const isColourway = (v: string | null): v is Colourway =>
  v !== null && (COLOURWAYS as readonly string[]).includes(v);

type ColourwayContext = {
  colourway: Colourway;
  scheme: Scheme;
  setColourway: (next: Colourway) => void;
  /** False until the stored choice has been read — see `ColourwayProvider`. */
  ready: boolean;
};

const Ctx = createContext<ColourwayContext | null>(null);

/**
 * Holds the chosen colourway and paints it onto the tree as CSS variables.
 *
 * Two axes, deliberately independent: the **scheme** comes from the OS
 * (`app.json` sets `userInterfaceStyle: "automatic"`) and the **colourway** is
 * the single thing the person picks. Together they select one of four authored
 * palettes.
 *
 * `ready` exists because the stored choice arrives asynchronously. Rendering the
 * default first and correcting it a frame later is a visible colour flash on
 * every cold start, so the caller holds the splash until this is true — the same
 * thing the plan/draft hydration in `store.tsx` already does.
 */
export function ColourwayProvider({ children }: { children: React.ReactNode }) {
  const scheme: Scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const [colourway, setColourwayState] = useState<Colourway>(DEFAULT_COLOURWAY);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      // A read failure is not worth blocking launch over — the default is a
      // perfectly good app, just not necessarily the one he last chose.
      const stored = await AsyncStorage.getItem(STORAGE_KEY).catch(() => null);
      if (cancelled) return;
      if (isColourway(stored)) setColourwayState(stored);
      setReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const setColourway = useCallback((next: Colourway) => {
    // Optimistic: the toggle should feel instant. If the write fails the choice
    // simply does not survive a restart, which beats a laggy control.
    setColourwayState(next);
    AsyncStorage.setItem(STORAGE_KEY, next).catch(() => {});
  }, []);

  const value = useMemo(
    () => ({ colourway, scheme, setColourway, ready }),
    [colourway, scheme, setColourway, ready],
  );

  return (
    <Ctx.Provider value={value}>
      <View style={vars(paletteVars(colourway, scheme))} className="flex-1">
        {children}
      </View>
    </Ctx.Provider>
  );
}

export function useColourway(): ColourwayContext {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useColourway must be used inside a ColourwayProvider');
  return ctx;
}
