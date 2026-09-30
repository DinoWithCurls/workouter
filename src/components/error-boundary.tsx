import { vars } from 'nativewind';
import React from 'react';
import {
  Pressable,
  ScrollView,
  Text,
  useColorScheme,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { paletteVars } from '@/theme/palettes';

type Props = { children: React.ReactNode };
type State = { error: Error | null };

/**
 * Catches a render throw so it does not become a white screen. It matters because a
 * failure would land mid-set with the log behind it. "Try again" remounts the tree
 * rather than restarting.
 *
 * The copy stays general on purpose: the draft write is debounced 250ms so the last
 * tap may not be saved, and a bad plan can itself cause a render throw, so claims
 * like "the data is fine" would be guesses. What is always true is that the log is on
 * the device and the screen is retryable.
 */
export class ErrorBoundary extends React.Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  render() {
    if (!this.state.error) return this.props.children;
    return <Fallback error={this.state.error} onRetry={() => this.setState({ error: null })} />;
  }
}

function Fallback({ error, onRetry }: { error: Error; onRetry: () => void }) {
  // This sits outside `ColourwayProvider` so a throw inside the provider is still
  // caught, which means no palette variables are painted here. It paints its own from
  // the default colourway: a screen meant to work when other things have failed
  // cannot depend on a context.
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const { height: windowHeight } = useWindowDimensions();

  return (
    <View style={vars(paletteVars('court', scheme))} className="flex-1">
      <SafeAreaView className="flex-1 bg-ground">
        <View className="flex-1 justify-center gap-4 p-6">
          <Text className="text-3xl font-black text-ink">Something broke</Text>
          <Text className="text-sm font-medium text-ink/70">
            Your log is saved on this device, so it should be unaffected. Try again — if it keeps
            happening, the details below say what failed.
          </Text>

          {/* A share of the screen, not a fixed height, so a long message never pushes
              the retry button off the bottom. */}
          <ScrollView
            style={{ maxHeight: windowHeight * 0.2 }}
            className="rounded-control border-[2.5px] border-ink bg-surface"
            contentContainerStyle={{ padding: 12 }}>
            <Text className="text-xs font-medium text-ink/60">{error.message}</Text>
          </ScrollView>

          <Pressable
            onPress={onRetry}
            accessibilityRole="button"
            className="min-h-14 items-center justify-center rounded-control border-[3px] border-ink bg-action py-3">
            <Text className="text-sm font-black tracking-wide text-action-ink">TRY AGAIN</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    </View>
  );
}
