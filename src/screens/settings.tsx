import { useNavigation } from '@react-navigation/native';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PageHeader } from '@/components/ui/page-header';
import { Segmented } from '@/components/ui/segmented';
import { font as lookFont, lookTokens, paint, sepLineStyle } from '@/theme/looks';
import { useLook } from '@/theme/look';
import {
  LOOK_LABELS,
  LOOKS,
  type Look,
  type Scheme,
  type SchemePreference,
} from '@/theme/palettes';

const LOOK_DESCRIPTIONS: Record<Look, string> = {
  floor: 'Dark-first, one signal yellow, big condensed numbers',
  day: 'Each day type has its own colour',
  ledger: 'Paper and ink, numbers in columns',
};

const MODES: { value: SchemePreference; label: string }[] = [
  { value: 'system', label: 'Follow phone' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

/**
 * Settings, reached from You.
 *
 * TODO(redesign phase 6): rest timer, units, sync and first-time setup. For now it
 * holds the look, light/dark, and the way into Paste a plan.
 */
export default function SettingsScreen() {
  const navigation = useNavigation();
  const { look, setLook, scheme, schemePreference, setSchemePreference, tokens, color, font } =
    useLook();

  const sectionLabel = (text: string, marginTop: number) => (
    <Text style={{ ...font('text', 700), fontSize: 14, marginTop, color: color('inkMuted') }}>
      {text}
    </Text>
  );

  return (
    <SafeAreaView className="flex-1 bg-ground" edges={['top']}>
      <PageHeader back="You" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24 }}>
        <Text
          accessibilityRole="header"
          style={{ ...font('text', tokens.titleFw, tokens.headW), fontSize: 28, color: color('ink') }}>
          Settings
        </Text>

        {sectionLabel('Look', 18)}
        <View style={{ marginTop: 8, gap: 10 }}>
          {LOOKS.map((k) => (
            <LookCard
              key={k}
              look={k}
              scheme={scheme}
              selected={k === look}
              onPress={() => setLook(k)}
            />
          ))}
        </View>

        <View style={{ marginTop: 16 }}>
          <Segmented
            accessibilityLabel="Light or dark"
            options={MODES}
            value={schemePreference}
            onChange={(next) => next && setSchemePreference(next)}
          />
        </View>

        {sectionLabel('Plans', 24)}
        <Pressable
          onPress={() => navigation.navigate('PasteAPlan')}
          accessibilityRole="button"
          style={{ minHeight: 60, ...sepLineStyle(tokens, color('rule')) }}
          className="flex-row items-center justify-between">
          <View style={{ gap: 2 }}>
            <Text style={{ ...font('text', 600), fontSize: 16, color: color('ink') }}>
              Paste a plan
            </Text>
            <Text style={{ ...font('text', 400), fontSize: 14, color: color('inkMuted') }}>
              {"If the coach can't be reached"}
            </Text>
          </View>
          <Text style={{ ...font('text', 400), fontSize: 20, color: color('inkMuted') }}>›</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

/**
 * A look, drawn small in its own colours and type: a load and a Log set button. It
 * follows the current light/dark, so the three compare like with like, and uses the
 * pull palette so Day colour shows a day's hue rather than its neutral.
 */
function LookCard({
  look,
  scheme,
  selected,
  onPress,
}: {
  look: Look;
  scheme: Scheme;
  selected: boolean;
  onPress: () => void;
}) {
  const { tokens, color, font } = useLook();
  const own = lookTokens(look, scheme, 'pull');
  const p = (slot: Parameters<typeof paint>[0]) => paint(slot, look, scheme, 'pull');

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={`${LOOK_LABELS[look]}. ${LOOK_DESCRIPTIONS[look]}`}
      style={{
        padding: 10,
        gap: 14,
        borderRadius: tokens.rL,
        boxShadow: selected ? `0 0 0 2.5px ${color('ink')}` : `0 0 0 1px ${color('rule')}`,
      }}
      className="flex-row items-center">
      <View
        style={{
          width: 112,
          height: 84,
          padding: 8,
          borderRadius: own.rBtn,
          backgroundColor: p('ground'),
          boxShadow: '0 0 0 1px rgba(127,127,127,0.2)',
        }}
        className="justify-between overflow-hidden">
        <View className="flex-row items-baseline" style={{ gap: 4 }}>
          <Text
            style={{
              ...lookFont(look, 'num', 800, own.numW),
              fontSize: 30,
              lineHeight: 27,
              color: p('ink'),
            }}>
            40
          </Text>
          <Text style={{ ...lookFont(look, 'num', 500), fontSize: 11, color: p('inkMuted') }}>
            × 12
          </Text>
        </View>
        <View
          style={{ height: 22, paddingHorizontal: 8, borderRadius: own.rBtn, backgroundColor: p('action') }}
          className="justify-center">
          <Text style={{ ...lookFont(look, 'text', 700), fontSize: 10, color: p('actionInk') }}>
            Log set
          </Text>
        </View>
      </View>

      <View className="flex-1" style={{ gap: 3 }}>
        <Text style={{ ...font('text', 700), fontSize: 17, color: color('ink') }}>
          {LOOK_LABELS[look]}
        </Text>
        <Text
          style={{ ...font('text', 400), fontSize: 14, lineHeight: 19.6, color: color('inkMuted') }}>
          {LOOK_DESCRIPTIONS[look]}
        </Text>
        {selected ? (
          <Text style={{ ...font('text', 700), fontSize: 13, color: color('ink') }}>Selected</Text>
        ) : null}
      </View>
    </Pressable>
  );
}
