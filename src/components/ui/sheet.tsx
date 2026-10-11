import React, { useEffect } from 'react';
import { BackHandler, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, FadeIn, SlideInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { edgeShadow } from '@/theme/looks';
import { useLook } from '@/theme/look';

const ENTER = SlideInDown.duration(220).easing(Easing.out(Easing.ease));

/**
 * A sheet over the screen: a scrim that closes it, and a panel from below with a
 * title and Close. Used for How to and Equipment.
 *
 * Drawn inside the screen rather than in a `Modal`: a Modal on Android lays out
 * short of the navigation bar first and then grows, and the panel's entering
 * animation pins it where it first landed, leaving a gap under it. The screen
 * that hosts it renders it last, over everything. Back closes it.
 *
 * Reanimated's entering animations follow the phone's reduce-motion setting.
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
  const { tokens, color, font } = useLook();
  const { bottom } = useSafeAreaInsets();

  useEffect(() => {
    if (!visible) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });
    return () => sub.remove();
  }, [visible, onClose]);

  if (!visible) return null;

  return (
    <View style={StyleSheet.absoluteFill} className="justify-end">
      <Animated.View entering={FadeIn.duration(220)} style={StyleSheet.absoluteFill}>
        <Pressable
          style={[StyleSheet.absoluteFill, { backgroundColor: color(tokens.scrim) }]}
          onPress={onClose}
          accessible={false}
          importantForAccessibility="no"
        />
      </Animated.View>

      <Animated.View
        entering={ENTER}
        accessibilityViewIsModal
        style={{
          maxHeight: '86%',
          backgroundColor: color(tokens.sheetBg),
          borderTopLeftRadius: tokens.sheetR,
          borderTopRightRadius: tokens.sheetR,
          boxShadow: tokens.sheetTop ? edgeShadow(tokens.sheetTop, color) : undefined,
        }}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingTop: 8, paddingHorizontal: 20, paddingBottom: 20 + bottom, gap: 12 }}>
          <View style={{ minHeight: 48 }} className="flex-row items-center justify-between">
            <Text
              accessibilityRole="header"
              style={{ ...font('text', tokens.titleFw, tokens.headW), fontSize: 20, color: color('ink') }}>
              {title}
            </Text>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              style={{ height: 48, paddingHorizontal: 4 }}
              className="justify-center">
              <Text style={{ ...font('text', 600), fontSize: 15, color: color('inkMuted') }}>Close</Text>
            </Pressable>
          </View>
          {children}
        </ScrollView>
      </Animated.View>
    </View>
  );
}
