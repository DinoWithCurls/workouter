import React from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { makeStyles } from '@/theme/use-theme';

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
  const styles = useStyles();

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.body}>
        <Text style={styles.title}>Something broke</Text>
        <Text style={styles.reassure}>
          Your log is safe — everything you&apos;d already tapped in was saved. This is the screen
          failing to draw, not the data.
        </Text>

        <ScrollView style={styles.detailBox} contentContainerStyle={styles.detailPad}>
          <Text style={styles.detail}>{error.message}</Text>
        </ScrollView>

        <Pressable onPress={onRetry} accessibilityRole="button" style={styles.retry}>
          <Text style={styles.retryLabel}>Try again</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const useStyles = makeStyles(({ colors, shape, type }) => ({
  screen: { flex: 1, backgroundColor: colors.background },
  body: { flex: 1, justifyContent: 'center', gap: 16, padding: 24 },

  title: { ...type.headlineSmall, color: colors.onSurface },
  reassure: { ...type.bodyMedium, color: colors.onSurfaceVariant },

  detailBox: {
    maxHeight: 160,
    borderRadius: shape.md,
    backgroundColor: colors.surfaceContainer,
  },
  detailPad: { padding: 12 },
  detail: { ...type.bodySmall, color: colors.onSurfaceVariant },

  retry: {
    height: 56,
    borderRadius: shape.full,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
  },
  retryLabel: { ...type.labelLarge, color: colors.onPrimary },
}));
