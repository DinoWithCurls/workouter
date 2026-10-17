import { useIsRestoring } from '@tanstack/react-query';
import React, { Fragment, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useLibrary } from '@/api/query';
import type { Library } from '@/api/schema';
import { setLibrary } from '@/data';
import { useLook } from '@/theme/look';

/**
 * Every screen is drawn from the movement library, so nothing renders until the app
 * holds one: the copy the phone kept from the last time the server answered, or the
 * first answer. `loading` is the wait for either, and `unreachable` is a phone that
 * has neither and cannot get one.
 */
export type LibraryState = {
  status: 'loading' | 'unreachable' | 'ready';
  retry: () => void;
  /** A read is under way, so a second tap does nothing and the button says so. */
  trying: boolean;
  /** Changes whenever the library does, so what was drawn from the old one is drawn again. */
  version: number;
};

export function useLibraryGate(): LibraryState {
  const restoring = useIsRestoring();
  const { data, isError, fetchStatus, refetch } = useLibrary();
  const [held, setHeld] = useState<{ library: Library; version: number } | null>(null);

  // Set while rendering, before the children below it are rendered, so that no pass
  // draws with the library it replaced. Setting is idempotent; the state follows the
  // data so a library that changes later is held and drawn the same way.
  if (data && data !== held?.library) {
    setLibrary(data);
    setHeld({ library: data, version: (held?.version ?? 0) + 1 });
  }

  // A phone with no connection pauses the first read instead of failing it. Once it
  // has failed, the screen stays up through Try again: a read of a query with no data
  // clears the error while it runs, and the gate would otherwise go blank meanwhile.
  const [failed, setFailed] = useState(false);
  const unreachable = failed || (!data && !restoring && (isError || fetchStatus === 'paused'));
  if (unreachable && !failed) setFailed(true);
  return {
    status: held ? 'ready' : unreachable ? 'unreachable' : 'loading',
    retry: () => void refetch(),
    trying: fetchStatus === 'fetching',
    version: held?.version ?? 0,
  };
}

/** The app, once there is a library to draw it from; the way out when there is none. */
export function LibraryGate({ gate, children }: { gate: LibraryState; children: React.ReactNode }) {
  if (gate.status === 'ready') return <Fragment key={gate.version}>{children}</Fragment>;
  if (gate.status === 'unreachable') return <ServerNeeded onRetry={gate.retry} trying={gate.trying} />;
  return null;
}

function ServerNeeded({ onRetry, trying }: { onRetry: () => void; trying: boolean }) {
  const { tokens, color, font } = useLook();
  return (
    <SafeAreaView className="flex-1 justify-center bg-ground p-8">
      <View style={{ gap: 12 }}>
        <Text
          accessibilityRole="header"
          style={{
            ...font('text', tokens.titleFw, tokens.titleW),
            fontSize: tokens.titleFs,
            lineHeight: tokens.titleFs * 1.1,
            letterSpacing: -0.01 * tokens.titleFs,
            color: color('ink'),
          }}>
          Can’t reach the server
        </Text>
        <Text style={{ ...font('text', 400), fontSize: 16, lineHeight: 24, color: color('inkMuted') }}>
          This phone needs the server once to load the movement list. Check the connection and try again.
        </Text>
      </View>
      <Pressable
        onPress={onRetry}
        disabled={trying}
        accessibilityRole="button"
        accessibilityState={{ disabled: trying }}
        style={{
          height: 52,
          marginTop: 24,
          backgroundColor: color('action'),
          borderRadius: tokens.rBtn,
          opacity: trying ? 0.6 : 1,
        }}
        className="items-center justify-center">
        <Text style={{ ...font('text', 700), fontSize: 15, color: color('actionInk') }}>
          {trying ? 'Trying…' : 'Try again'}
        </Text>
      </Pressable>
    </SafeAreaView>
  );
}
