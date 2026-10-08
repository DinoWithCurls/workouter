import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext, useEffect, useMemo, useState } from 'react';

/**
 * His settings that aren't the look: for now, whether Logging shows the rest timer.
 * Kept on the phone; the server never needs them.
 */
const REST_TIMER_KEY = 'workouter.restTimer';

type Prefs = { restTimer: boolean; setRestTimer: (on: boolean) => void };

const PrefsContext = createContext<Prefs | null>(null);

export function PrefsProvider({ children }: { children: React.ReactNode }) {
  // On until read otherwise: the timer is the default, and a read that fails keeps it.
  const [restTimer, setState] = useState(true);
  useEffect(() => {
    AsyncStorage.getItem(REST_TIMER_KEY)
      .then((v) => v === 'off' && setState(false))
      .catch(() => {});
  }, []);
  const value = useMemo<Prefs>(
    () => ({
      restTimer,
      setRestTimer: (on) => {
        setState(on);
        AsyncStorage.setItem(REST_TIMER_KEY, on ? 'on' : 'off').catch(() => {});
      },
    }),
    [restTimer],
  );
  return <PrefsContext.Provider value={value}>{children}</PrefsContext.Provider>;
}

export function usePrefs(): Prefs {
  const p = useContext(PrefsContext);
  if (!p) throw new Error('usePrefs must be used inside <PrefsProvider>');
  return p;
}
