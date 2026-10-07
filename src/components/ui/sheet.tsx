import { vars } from 'nativewind';
import React from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, FadeIn, SlideInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { edgeShadow } from '@/theme/looks';
import { useLook } from '@/theme/look';
import { paletteVars } from '@/theme/palettes';

const ENTER = SlideInDown.duration(220).easing(Easing.out(Easing.ease));

/**
 * A sheet over the screen: a scrim that closes it, and a panel from below with a
 * title and Close. Used for How to and Equipment.
 *
 * A `Modal` is its own native root, so the palette variables are applied again
 * inside it (see `Dialog`). Reanimated's entering animations follow the phone's
 * reduce-motion setting on their own.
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
  const { look, scheme, tint, tokens, color, font } = useLook();
  const { bottom } = useSafeAreaInsets();

  return (
    <Modal visible={visible} transparent animationType="none" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <View style={vars(paletteVars(look, scheme, tint))} className="flex-1 justify-end">
        <Animated.View entering={FadeIn.duration(220)} style={StyleSheet.absoluteFill}>
          <Pressable
            style={[StyleSheet.absoluteFill, { backgroundColor: color(tokens.scrim) }]}
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="Close"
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
    </Modal>
  );
}
