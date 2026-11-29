import { vars } from 'nativewind';
import React, { useEffect, useState } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
  type ViewStyle,
} from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/button';
import { ThemedText } from '@/components/ui/themed-text';
import { edgeShadow } from '@/theme/looks';
import { useLook } from '@/theme/look';
import { paletteVars } from '@/theme/palettes';

/**
 * The panel slides in with a transform. The Modal's root first lays out without the
 * system bars and then grows to full height, and a Reanimated layout animation
 * (`entering`) would pin the panel where the Modal first laid it out, leaving a strip
 * under it as tall as the bars. A transform leaves its position to flex. The slide is
 * skipped when the phone's reduce-motion setting is on.
 */
function Rising({ style, children }: { style: ViewStyle; children: React.ReactNode }) {
  const { height } = useWindowDimensions();
  const reduced = useReducedMotion();
  const y = useSharedValue(reduced ? 0 : height);
  useEffect(() => {
    if (!reduced) y.value = withTiming(0, { duration: 220, easing: Easing.out(Easing.ease) });
  }, [reduced, y]);
  const slide = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  return (
    <Animated.View accessibilityViewIsModal style={[style, slide]}>
      {children}
    </Animated.View>
  );
}

/**
 * A sheet over the screen: a scrim that closes it, and a panel from below with a
 * title and Close. Used for How to, Equipment, the Week menu and the You screen's edits.
 *
 * It is drawn in a `Modal`, a window of its own above the screen, for two reasons: the
 * native tab bar belongs to the screen underneath and would otherwise ride up over the
 * sheet with the keyboard, and the panel needs a `KeyboardAvoidingView` that spans the
 * whole window to stay above the keyboard while a field in it is typed in. Back closes it.
 *
 * A Modal is a separate native root, so the palette is applied inside it again.
 */
export function Sheet({
  visible,
  title,
  onClose,
  children,
}: {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const { scheme, tint, tokens, color } = useLook();
  const { bottom } = useSafeAreaInsets();
  // With the keyboard up the navigation bar is under it, so its inset is not padding.
  const [typing, setTyping] = useState(false);

  useEffect(() => {
    if (!visible) return;
    const show = Keyboard.addListener('keyboardDidShow', () => setTyping(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setTyping(false));
    return () => {
      show.remove();
      hide.remove();
      setTyping(false);
    };
  }, [visible]);

  if (!visible) return null;

  return (
    <Modal transparent animationType="none" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <View style={[vars(paletteVars(scheme, tint)), StyleSheet.absoluteFill]}>
        <KeyboardAvoidingView behavior="padding" style={StyleSheet.absoluteFill} className="justify-end">
          <Animated.View entering={FadeIn.duration(220)} style={StyleSheet.absoluteFill}>
            <Pressable
              style={[StyleSheet.absoluteFill, { backgroundColor: color(tokens.scrim) }]}
              onPress={onClose}
              accessible={false}
              importantForAccessibility="no"
            />
          </Animated.View>

          <Rising
            style={{
              maxHeight: '86%',
              backgroundColor: color(tokens.sheetBg),
              borderTopLeftRadius: tokens.sheetRadius,
              borderTopRightRadius: tokens.sheetRadius,
              boxShadow: tokens.sheetTop ? edgeShadow(tokens.sheetTop, color) : undefined,
            }}>
            <ScrollView
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{
                paddingTop: 8,
                paddingHorizontal: 20,
                paddingBottom: 20 + (typing ? 0 : bottom),
                gap: 12,
              }}>
              <View style={{ minHeight: 48 }} className="flex-row items-center justify-between">
                <ThemedText accessibilityRole="header" weight={tokens.titleWeight} size={20} tone="ink">
                  {title}
                </ThemedText>
                <Button label="Close" tone="inkMuted" onPress={onClose} />
              </View>
              {children}
            </ScrollView>
          </Rising>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}
