import { vars } from 'nativewind';
import React from 'react';
import { Pressable, ScrollView, Text, useColorScheme, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { paletteVars } from '@/theme/palettes';

type Props = { children: React.ReactNode };
type State = { error: Error | null };

/**
 * Catches a render throw so it doesn't become a white screen.
 *
 * This matters more here than in most apps: the moment it fires is mid-set, in a
 * gym, and the thing behind the white screen is the log — which is the product.
 * Nothing has been lost when this shows (the draft is written to AsyncStorage
 * within 250ms of every change), and saying so is most of the job. "Try again"
 * remounts the tree rather than restarting, so an unrelated screen failing can't
 * strand you away from the sets you already logged.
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
  // This screen sits *outside* `ColourwayProvider` — deliberately, so that a throw
  // inside the provider is still caught rather than taking the boundary with it.
  // The cost is that no palette variables have been painted onto the tree here, so
  // every semantic class would resolve to nothing. It paints its own, from the
  // default colourway: a screen whose entire job is working when other things have
  // failed cannot depend on a context.
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';

  return (
    <View style={vars(paletteVars('court', scheme))} className="flex-1">
      <SafeAreaView className="flex-1 bg-ground">
        <View className="flex-1 justify-center gap-4 p-6">
          <Text className="text-3xl font-black text-ink">Something broke</Text>
          <Text className="text-sm font-medium text-ink/70">
            Your log is safe — everything you&apos;d already tapped in was saved. This is the screen
            failing to draw, not the data.
          </Text>

          <ScrollView
            style={{ maxHeight: 160 }}
            className="rounded-control border-[2.5px] border-ink bg-surface"
            contentContainerStyle={{ padding: 12 }}>
            <Text className="text-xs font-medium text-ink/60">{error.message}</Text>
          </ScrollView>

          <Pressable
            onPress={onRetry}
            accessibilityRole="button"
            className="h-14 items-center justify-center rounded-control border-[3px] border-ink bg-action">
            <Text className="text-sm font-black tracking-wide text-action-ink">TRY AGAIN</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    </View>
  );
}
