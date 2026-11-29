import { useIsRestoring } from '@tanstack/react-query';
import React, { Fragment, useState } from 'react';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useLibrary } from '@/api/query';
import { REFUSED_BODY, REFUSED_TITLE, usePhoneRefused } from '@/api/refused';
import type { Library } from '@/api/schema';
import { Button } from '@/components/ui/button';
import { ThemedText } from '@/components/ui/themed-text';
import { setLibrary } from '@/data';
import { useLook } from '@/theme/look';

/**
 * Every screen is drawn from the movement library, so nothing renders until the app
 * holds one: the copy the phone kept from the last time the server answered, or the
 * first answer. `loading` is the wait for either, and `unreachable` is a phone that
 * has neither and cannot get one.
 */
type LibraryState = {
  status: 'loading' | 'unreachable' | 'ready';
  retry: () => void;
  /** A read is under way, so a second tap does nothing and the button says so. */
  trying: boolean;
  /** Changes whenever the library does, so what was drawn from the old one is drawn again. */
  version: number;
  /** The server answered that it is set up for another phone. */
  refused: boolean;
};

export function useLibraryGate(): LibraryState {
  const restoring = useIsRestoring();
  // Asked before the first read, so watching for a refusal has begun when it comes.
  const refused = usePhoneRefused();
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
    refused,
  };
}

/** The app, once there is a library to draw it from; the way out when there is none. */
export function LibraryGate({ gate, children }: { gate: LibraryState; children: React.ReactNode }) {
  if (gate.status === 'ready') return <Fragment key={gate.version}>{children}</Fragment>;
  if (gate.status === 'unreachable') return <ServerNeeded onRetry={gate.retry} trying={gate.trying} refused={gate.refused} />;
  return null;
}

function ServerNeeded({ onRetry, trying, refused }: { onRetry: () => void; trying: boolean; refused: boolean }) {
  const { tokens } = useLook();
  return (
    <SafeAreaView className="flex-1 justify-center bg-ground p-8">
      <View style={{ gap: 12 }}>
        <ThemedText
          accessibilityRole="header"
          weight={tokens.titleWeight}
          size={tokens.titleSize}
          tone="ink"
          style={{ lineHeight: tokens.titleSize * 1.1, letterSpacing: -0.01 * tokens.titleSize }}>
          {refused ? REFUSED_TITLE : 'Can’t reach the server'}
        </ThemedText>
        <ThemedText size={16} tone="inkMuted" style={{ lineHeight: 24 }}>
          {refused
            ? REFUSED_BODY
            : 'This phone needs the server once to load the movement list. Check the connection and try again.'}
        </ThemedText>
      </View>
      <Button
        variant="primary"
        kind="main"
        label={trying ? 'Trying…' : 'Try again'}
        disabled={trying}
        onPress={onRetry}
        style={{ marginTop: 24 }}
      />
    </SafeAreaView>
  );
}
