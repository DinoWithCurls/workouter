import { useNavigation } from '@react-navigation/native';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useLook } from '@/theme/look';

/**
 * You: what shapes the training (constraints) and the dated profile.
 *
 * TODO(redesign phase 6): constraints, profile and bodyweight. Until then this is the
 * header and the way into Settings.
 */
export default function YouScreen() {
  const navigation = useNavigation();
  const { tokens, color, font } = useLook();

  return (
    <SafeAreaView className="flex-1 bg-ground" edges={['top']}>
      <ScrollView contentContainerStyle={{ paddingTop: 8, paddingHorizontal: 16, paddingBottom: 24 }}>
        <View
          style={{
            minHeight: 52,
            borderBottomWidth: tokens.headRule,
            borderBottomColor: color('ink'),
          }}
          className="flex-row items-center justify-between">
          <Text
            accessibilityRole="header"
            style={{
              ...font('text', tokens.titleFw, tokens.titleW),
              fontSize: tokens.titleFs,
              lineHeight: tokens.titleFs,
              color: color('ink'),
            }}>
            You
          </Text>
          <Pressable
            onPress={() => navigation.navigate('Tabs', { screen: 'You', params: { screen: 'Settings' } })}
            accessibilityRole="button"
            style={{ height: 48, paddingHorizontal: 4 }}
            className="justify-center">
            <Text style={{ ...font('text', 600), fontSize: 15, color: color('inkMuted') }}>
              Settings
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
