import * as Clipboard from 'expo-clipboard';
import React, { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import app from '../../app.json';
import { setsLogged } from '@/store/log';
import { crashDetails, dayOf, recoveryTitle, type RecoveryRoute, savedSentence } from '@/store/recovery';
import { readStoredDraft, useStore, useStoreActions } from '@/store/store';
import { useLook } from '@/theme/look';

/** How long "Copied" stays on the button. */
const COPIED_MS = 3000;

/** Set by Settings' developer row; the next screen to render throws, once. */
let armed = false;
export const armThrowOnNextScreen = () => {
  armed = true;
};
export const disarmThrow = () => {
  armed = false;
};

/** Renders nothing, unless armed, in a development build. It is how Recovery is seen on a phone. */
function ThrowWhenArmed() {
  if (__DEV__ && armed) throw new Error('Thrown on purpose by "Throw on next screen" in Settings.');
  return null;
}

type Props = { route: RecoveryRoute; children: React.ReactNode };
type State = { error: Error | null; componentStack: string | null };

/**
 * Catches a render throw in one screen of the root navigator (Tabs included) and
 * replaces it with Recovery, drawn in the current look and without the tab bar. It
 * sits inside the look and the store, which the outermost `ErrorBoundary` cannot:
 * that one is for a throw in the providers themselves.
 *
 * "Try again" remounts this screen and nothing else.
 */
export class ScreenBoundary extends React.Component<Props, State> {
  state: State = { error: null, componentStack: null };

  static getDerivedStateFromError(error: Error): Partial<State> {
    return { error };
  }

  componentDidCatch(_: Error, info: React.ErrorInfo) {
    // Cleared once it has landed here, not where it threw: React renders a throwing
    // component again before giving up on it, and the second render must throw too.
    disarmThrow();
    this.setState({ componentStack: info.componentStack ?? null });
  }

  render() {
    const { error, componentStack } = this.state;
    if (!error) {
      return (
        <>
          {this.props.children}
          <ThrowWhenArmed />
        </>
      );
    }
    return (
      <Recovery
        error={error}
        componentStack={componentStack}
        route={this.props.route}
        onRetry={() => this.setState({ error: null, componentStack: null })}
      />
    );
  }
}

function Recovery({
  error,
  componentStack,
  route,
  onRetry,
}: {
  error: Error;
  componentStack: string | null;
  route: RecoveryRoute;
  onRetry: () => void;
}) {
  const { tokens, color, font } = useLook();
  const { top, bottom } = useSafeAreaInsets();
  const { ready } = useStore();
  const { flushDraft } = useStoreActions();
  const [saved, setSaved] = useState<string | null>(null);
  const [copy, setCopy] = useState<'copied' | 'failed' | null>(null);
  const copyTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // The first sentence counts what is safe, so it counts from storage: the log is
  // written now (the auto-save waits a moment) and read back, and only what comes back
  // is claimed. If either step fails, no number is claimed.
  useEffect(() => {
    let live = true;
    (async () => {
      const day = dayOf(route);
      let sentence: string;
      try {
        const written = await flushDraft();
        // Nothing in memory is nothing logged only once launch has read what is on disk.
        const stored = written ? await readStoredDraft(written.week) : null;
        sentence = stored
          ? savedSentence(setsLogged(stored, day), { day, week: stored.week })
          : savedSentence(ready ? 0 : null, { day });
      } catch {
        sentence = savedSentence(null, { day });
      }
      if (live) setSaved(sentence);
    })();
    return () => {
      live = false;
    };
    // Once per break: the route and the store's readiness are as they were when it broke.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => () => clearTimeout(copyTimer.current), []);

  const onCopy = async () => {
    try {
      await Clipboard.setStringAsync(crashDetails({ error, componentStack, route, version: app.expo.version }));
      setCopy('copied');
    } catch {
      setCopy('failed');
    }
    clearTimeout(copyTimer.current);
    copyTimer.current = setTimeout(() => setCopy(null), COPIED_MS);
  };

  return (
    <View style={{ paddingTop: top, paddingBottom: 16 + bottom, paddingHorizontal: 20 }} className="flex-1 bg-ground">
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', gap: 14 }}>
        <Text
          accessibilityRole="header"
          style={{ ...font('text', tokens.titleFw, tokens.headW), fontSize: 30, lineHeight: 33, color: color('ink') }}>
          {recoveryTitle(route)}
        </Text>
        {saved ? (
          <Text style={{ ...font('text', 400), fontSize: 17, lineHeight: 25.5, color: color('ink') }}>{saved}</Text>
        ) : null}
        <Text style={{ ...font('text', 400), fontSize: 15, lineHeight: 22.5, color: color('inkMuted') }}>
          Trying again usually fixes it. If it keeps happening, copy the details for a bug report.
        </Text>
      </ScrollView>

      <View style={{ gap: 8 }}>
        <Pressable
          onPress={onRetry}
          accessibilityRole="button"
          style={{ height: 60, borderRadius: tokens.rBtn, backgroundColor: color('action') }}
          className="items-center justify-center">
          <Text style={{ ...font('text', 700), fontSize: 18, color: color('actionInk') }}>Try again</Text>
        </Pressable>
        <Pressable onPress={onCopy} accessibilityRole="button" style={{ height: 52 }} className="items-center justify-center">
          <Text accessibilityLiveRegion="polite" style={{ ...font('text', 600), fontSize: 15, color: color('ink') }}>
            {copy === 'copied' ? 'Copied. Paste it into a bug report.' : copy === 'failed' ? "Couldn't copy" : 'Copy details'}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}
