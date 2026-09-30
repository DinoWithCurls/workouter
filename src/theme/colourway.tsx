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
 * Court is the default because its ground is a hue rather than a brightness, so a
 * first launch looks the same day or night.
 */
const DEFAULT_COLOURWAY: Colourway = 'court';

const isColourway = (v: string | null): v is Colourway =>
  v !== null && (COLOURWAYS as readonly string[]).includes(v);

type ColourwayContext = {
  colourway: Colourway;
  scheme: Scheme;
  setColourway: (next: Colourway) => void;
  /** False until the stored choice has been read. */
  ready: boolean;
};

const Ctx = createContext<ColourwayContext | null>(null);

/**
 * Holds the chosen colourway and paints it onto the tree as CSS variables.
 *
 * The scheme comes from the OS (`userInterfaceStyle: "automatic"`) and the
 * colourway is the one thing the user picks; together they select one of four
 * palettes.
 *
 * `ready` exists because the stored choice arrives asynchronously; rendering the
 * default first would flash the wrong colours, so the caller holds the splash until
 * it is true.
 */
export function ColourwayProvider({ children }: { children: React.ReactNode }) {
  const scheme: Scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const [colourway, setColourwayState] = useState<Colourway>(DEFAULT_COLOURWAY);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      // A read failure is not worth blocking launch; the default is a good app.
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
    // Optimistic so the toggle feels instant; if the write fails the choice just
    // does not survive a restart.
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
