import { useNavigation } from '@react-navigation/native';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useBodyweight, useProfile } from '@/api/query';
import {
  awayText,
  bodyweightRow,
  clearedCards,
  constraintCards,
  profileRows,
  type Card,
} from '@/store/you';
import { sepLineStyle } from '@/theme/looks';
import { useLook } from '@/theme/look';

/** Today as "YYYY-MM-DD", on the phone's calendar. */
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/**
 * You: what is shaping his training, and the profile the coach plans from. Every
 * card says what the coach does with it, so a rule that holds his loads can be seen
 * here rather than in a file. The words live in `src/store/you.ts`.
 */
export default function YouScreen() {
  const navigation = useNavigation();
  const { tokens, color, font } = useLook();
  const profile = useProfile();
  const readings = useBodyweight();
  const [showCleared, setShowCleared] = useState(false);

  const p = profile.data;
  const cards = constraintCards(p);
  const cleared = clearedCards(p);
  const bw = bodyweightRow(readings.data, p);
  const rows = profileRows(p);
  const muted = { ...font('text', 400), fontSize: 14, lineHeight: 20, color: color('inkMuted') };
  const section = { ...font('text', tokens.titleFw, tokens.headW), fontSize: 20, color: color('ink') };
  const row = { minHeight: 52, gap: 12, ...sepLineStyle(tokens, color('rule')) };

  return (
    <SafeAreaView className="flex-1 bg-ground" edges={['top']}>
      <ScrollView contentContainerStyle={{ paddingTop: 8, paddingHorizontal: 16, paddingBottom: 24 }}>
        <View
          style={{ minHeight: 52, borderBottomWidth: tokens.headRule, borderBottomColor: color('ink') }}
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
            <Text style={{ ...font('text', 600), fontSize: 15, color: color('inkMuted') }}>Settings</Text>
          </Pressable>
        </View>

        {!p && profile.isError ? (
          <View style={{ marginTop: 16, gap: 8 }}>
            <Text style={muted}>Can’t reach the server, and this phone hasn’t read your profile yet.</Text>
            <Pressable onPress={() => void profile.refetch()} accessibilityRole="button" style={{ height: 48 }} className="justify-center self-start">
              <Text style={{ ...font('text', 700), fontSize: 15, color: color('ink') }}>Try again</Text>
            </Pressable>
          </View>
        ) : null}

        {p ? (
          <>
            <Text accessibilityRole="header" style={{ ...section, marginTop: 18 }}>
              What’s shaping my training
            </Text>
            <Text style={{ ...muted, marginTop: 4 }}>The coach reads everything here before every plan.</Text>

            <View style={{ marginTop: 12, gap: 10 }}>
              {cards.map((c) => (
                <ConstraintCard key={c.key} card={c} />
              ))}
            </View>

            <View style={row} className="mt-2 flex-row items-center">
              <Text style={{ ...font('text', 600), fontSize: 16, color: color('ink') }}>{awayText(p, today())}</Text>
            </View>

            {cleared.length > 0 ? (
              <>
                <Pressable
                  onPress={() => setShowCleared((v) => !v)}
                  accessibilityRole="button"
                  accessibilityLabel={`Cleared (${cleared.length})`}
                  accessibilityState={{ expanded: showCleared }}
                  style={{ minHeight: 48 }}
                  className="flex-row items-center justify-between">
                  <Text style={{ ...font('text', 600), fontSize: 15, color: color('inkMuted') }}>Cleared ({cleared.length})</Text>
                  <Text style={{ ...font('text', 700), fontSize: 15, color: color('ink') }}>{showCleared ? 'Hide' : 'Show'}</Text>
                </Pressable>
                {showCleared ? (
                  <View style={{ gap: 10 }}>
                    {cleared.map((c) => (
                      <ConstraintCard key={c.key} card={c} />
                    ))}
                  </View>
                ) : null}
              </>
            ) : null}

            <Text accessibilityRole="header" style={{ ...section, marginTop: 28 }}>
              Profile
            </Text>
            <Text style={{ ...muted, marginTop: 4 }}>Every change is kept, so the coach knows what was true in any week.</Text>

            {bw ? (
              <View style={{ ...row, paddingVertical: 10 }} className="mt-2 flex-row items-center justify-between">
                <Text style={{ ...font('text', 400), fontSize: 15, color: color('inkMuted') }}>Bodyweight</Text>
                <View className="items-end" style={{ gap: 2 }}>
                  <Text accessibilityLabel={`Bodyweight ${bw.kg}, ${bw.when}`} style={{ ...font('num', 800), fontSize: 26, color: color('ink') }}>
                    {bw.kg}
                  </Text>
                  <Text style={{ ...font('text', 400), fontSize: 13, color: color('inkMuted') }}>{bw.when}</Text>
                  {bw.before.map((b) => (
                    <Text key={b} style={{ ...font('num', 400), fontSize: 13, color: color('inkMuted') }}>
                      {b}
                    </Text>
                  ))}
                </View>
              </View>
            ) : null}

            {rows.map((r) => {
              // A short value sits on the label's line; a long one under it, left-aligned.
              const stacked = r.value.length > SHORT_VALUE || r.value.includes('\n');
              return (
                <View
                  key={r.label}
                  style={{ ...row, paddingVertical: 12, gap: stacked ? 4 : 12 }}
                  className={stacked ? 'justify-center' : 'flex-row items-center justify-between'}>
                  <Text style={{ ...font('text', 400), fontSize: 15, color: color('inkMuted') }}>{r.label}</Text>
                  <Text style={{ ...font('text', 600), fontSize: 16, lineHeight: 22, color: color('ink') }}>{r.value}</Text>
                </View>
              );
            })}
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

/** A profile value longer than this goes under its label. */
const SHORT_VALUE = 28;

/** A line longer than this is clamped until the card is opened. */
const LONG = 140;

function ConstraintCard({ card }: { card: Card }) {
  const { tokens, color, font } = useLook();
  const [open, setOpen] = useState(false);
  const long = card.lines.some((l) => l.text.length > LONG);
  const body = { ...font('text', 400), fontSize: 15, lineHeight: 22, color: color('ink') };

  return (
    <View
      style={{
        paddingVertical: 14,
        paddingHorizontal: 16,
        gap: 6,
        borderRadius: tokens.rL,
        backgroundColor: color(tokens.planBg),
        boxShadow: tokens.chipBd ? `inset 0 0 0 1px ${color('rule')}` : undefined,
      }}>
      <View className="flex-row justify-between" style={{ gap: 12 }}>
        <Text style={{ ...font('text', 700), fontSize: 13, color: color('inkMuted') }}>{card.kind}</Text>
        {card.date ? <Text style={{ ...font('text', 400), fontSize: 13, color: color('inkMuted') }}>{card.date}</Text> : null}
      </View>
      <Text accessibilityRole="header" style={{ ...font('text', 700), fontSize: 18, lineHeight: 24, color: color('ink') }}>
        {card.title}
      </Text>
      {card.lines.map((l) => (
        <Text key={l.label} numberOfLines={open ? undefined : 3} style={body}>
          <Text style={{ color: color('inkMuted') }}>{l.label} </Text>
          {l.text}
        </Text>
      ))}
      {long ? (
        <Pressable
          onPress={() => setOpen((v) => !v)}
          accessibilityRole="button"
          accessibilityLabel={`${open ? 'Less' : 'More'} about ${card.title}`}
          style={{ height: 44 }}
          className="justify-center self-start">
          <Text style={{ ...font('text', 700), fontSize: 15, color: color('ink') }}>{open ? 'Less' : 'More'}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}
