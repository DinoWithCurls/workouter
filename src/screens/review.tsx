import { useNavigation, type StaticScreenProps } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Diagram } from '@/components/diagrams';
import { Dialog } from '@/components/ui/dialog';
import { PageHeader } from '@/components/ui/page-header';
import type { RootStackParamList } from '@/navigation/tabs';
import type { PlanDay } from '@/schema';
import { dayTint, dayTitle } from '@/store/logging';
import { reviewRow, reviewSub, type ReviewRow } from '@/store/planning';
import { useStore } from '@/store/store';
import { hasSets } from '@/store/week';
import { usePlanning, useStartPlanning } from '@/sync/planning';
import { sepLineStyle } from '@/theme/looks';
import { TintScope, useLook } from '@/theme/look';

export type ReviewParams = { week: number; day: number };

/**
 * Review: the day the coach planned, to look over before training it. Got it keeps it;
 * Plan again asks for a different one, until the first set is logged. What each row
 * says lives in `src/store/planning.ts`.
 */
export default function ReviewScreen({ route }: StaticScreenProps<ReviewParams>) {
  const { week, day: dayNumber } = route.params;
  const { plan } = useStore();
  const day = plan?.week === week ? plan.days.find((d) => d.dayNumber === dayNumber) : undefined;
  return (
    // Day colour draws this page in the day's colours.
    <TintScope tint={day ? dayTint(day) : 'neutral'}>
      <Review week={week} dayNumber={dayNumber} day={day} />
    </TintScope>
  );
}

function Review({ week, dayNumber, day }: { week: number; dayNumber: number; day: PlanDay | undefined }) {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { tokens, color, font } = useLook();
  const { top, bottom } = useSafeAreaInsets();
  const { draft } = useStore();
  const { lookedOver } = usePlanning();
  const starter = useStartPlanning();
  const [asking, setAsking] = useState(false);

  const again = async () => {
    setAsking(false);
    if (await starter.run(week, dayNumber)) navigation.replace('Planning', { week, day: dayNumber });
  };
  const gotIt = () => {
    lookedOver(week, dayNumber);
    navigation.goBack();
  };
  const rows = day?.exercises.map(reviewRow) ?? [];

  return (
    <View style={{ paddingTop: top }} className="flex-1 bg-ground">
      <PageHeader back={`Week ${week}`} onBack={() => navigation.goBack()} />

      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24 }}>
        <Text
          accessibilityRole="header"
          style={{ ...font('text', tokens.titleFw, tokens.headW), paddingHorizontal: 4, fontSize: 28, color: color(tokens.dayCol) }}>
          {day ? dayTitle(day) : `Day ${dayNumber}`}
        </Text>
        <Text style={{ ...font('text', 400), marginTop: 4, paddingHorizontal: 4, fontSize: 15, color: color('inkMuted') }}>
          {day ? reviewSub(day) : 'Getting the plan from the server.'}
        </Text>

        <View
          style={{
            marginTop: 14,
            borderRadius: tokens.rL,
            paddingVertical: tokens.listPad[0],
            paddingHorizontal: tokens.listPad[1],
            backgroundColor: color(tokens.listBg),
            borderTopWidth: tokens.headRule,
            borderColor: color('ink'),
          }}>
          {rows.map((row, i) => (
            <Row key={i} row={row} />
          ))}
        </View>
      </ScrollView>

      <View style={{ paddingTop: 10, paddingHorizontal: 16, paddingBottom: 14 + bottom, gap: 8 }} className="flex-row">
        {day && draft && !hasSets(day, draft) ? (
          <Pressable
            onPress={() => setAsking(true)}
            accessibilityRole="button"
            style={{ height: 60, paddingHorizontal: 18, borderRadius: tokens.rBtn, boxShadow: `inset 0 0 0 1.5px ${color('rule')}` }}
            className="items-center justify-center">
            <Text style={{ ...font('text', 600), fontSize: 16, color: color('ink') }}>Plan again</Text>
          </Pressable>
        ) : null}
        <Pressable
          onPress={gotIt}
          accessibilityRole="button"
          style={{ height: 60, borderRadius: tokens.rBtn, backgroundColor: color('action') }}
          className="flex-1 items-center justify-center">
          <Text style={{ ...font('text', 700), fontSize: 18, color: color('actionInk') }}>Got it</Text>
        </Pressable>
      </View>

      <Dialog
        visible={asking}
        title={`Plan Day ${dayNumber} again from scratch?`}
        supportingText="The coach replaces this plan."
        actions={[
          { label: 'Keep it', onPress: () => setAsking(false) },
          { label: 'Plan again', onPress: again, tone: 'action' },
        ]}
        onDismiss={() => setAsking(false)}
      />
      {starter.dialog}
    </View>
  );
}

function Row({ row }: { row: ReviewRow }) {
  const { tokens, color, font } = useLook();
  return (
    <View
      style={{ gap: 12, paddingVertical: 10, ...sepLineStyle(tokens, color('rule')) }}
      className="flex-row items-start">
      <View
        style={{ width: 52, height: 52, borderRadius: tokens.r, backgroundColor: color(tokens.diagBg) }}
        className="items-center justify-center">
        <Diagram patternId={row.patternId} stroke={color('ink')} accent={color('diagramGear')} size={44} />
      </View>
      <View style={{ gap: 3, paddingTop: 4 }} className="min-w-0 flex-1">
        <Text style={{ ...font('text', 600, tokens.headW), fontSize: 17, color: color('ink') }}>{row.name}</Text>
        <Text style={{ ...font('num', 400), fontSize: 14, color: color('inkMuted') }}>{row.sub}</Text>
        {row.note ? (
          <Text style={{ ...font('text', 400), marginTop: 2, fontSize: 14, lineHeight: 20, color: color('note') }}>{row.note}</Text>
        ) : null}
      </View>
      {row.load ? (
        <Text
          numberOfLines={1}
          style={{ ...font('num', 800, tokens.loadW), paddingTop: 8, fontSize: tokens.loadFs, color: color('ink') }}>
          {row.load.value}
          {row.load.unit ? <Text style={{ ...font('num', 500), fontSize: 13, color: color('inkMuted') }}> {row.load.unit}</Text> : null}
        </Text>
      ) : null}
    </View>
  );
}
