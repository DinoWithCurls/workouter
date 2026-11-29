import { useNavigation, type StaticScreenProps } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Diagram } from '@/components/diagrams';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { PageHeader } from '@/components/ui/page-header';
import { ThemedText } from '@/components/ui/themed-text';
import type { RootStackParamList } from '@/navigation/tabs';
import type { PlanDay } from '@/schema';
import { dayTint, dayTitle } from '@/store/logging';
import { reviewRow, reviewSub, type ReviewRow } from '@/store/planning';
import { useStore } from '@/store/store';
import { hasSets } from '@/store/week';
import { usePlanning, useStartPlanning } from '@/sync/planning';
import { dividerStyle } from '@/theme/looks';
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
    // The page is drawn in the day's ink.
    <TintScope tint={day ? dayTint(day) : 'neutral'}>
      <Review week={week} dayNumber={dayNumber} day={day} />
    </TintScope>
  );
}

function Review({ week, dayNumber, day }: { week: number; dayNumber: number; day: PlanDay | undefined }) {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { tokens, color } = useLook();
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
        <ThemedText
          accessibilityRole="header"
          weight={tokens.titleWeight}
          size={28}
          tone={tokens.dayColor}
          style={{ paddingHorizontal: 4 }}>
          {day ? dayTitle(day) : `Day ${dayNumber}`}
        </ThemedText>
        <ThemedText size={15} tone="inkMuted" style={{ marginTop: 4, paddingHorizontal: 4 }}>
          {day ? reviewSub(day) : 'Getting the plan from the server.'}
        </ThemedText>

        <View
          style={{
            marginTop: 14,
            borderRadius: tokens.radiusLarge,
            paddingVertical: tokens.listPadding[0],
            paddingHorizontal: tokens.listPadding[1],
            backgroundColor: color(tokens.listBg),
            borderTopWidth: tokens.titleRule,
            borderColor: color('ink'),
          }}>
          {rows.map((row, i) => (
            <Row key={i} row={row} />
          ))}
        </View>
      </ScrollView>

      <View style={{ paddingTop: 10, paddingHorizontal: 16, paddingBottom: 14 + bottom, gap: 8 }} className="flex-row">
        {day && draft && !hasSets(day, draft) ? (
          <Button variant="outline" kind="back" label="Plan again" onPress={() => setAsking(true)} />
        ) : null}
        <Button variant="primary" kind="main" label="Got it" onPress={gotIt} className="flex-1" />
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
  const { tokens, color } = useLook();
  return (
    <View
      style={{ gap: 12, paddingVertical: 10, ...dividerStyle(tokens, color('rule')) }}
      className="flex-row items-start">
      <View
        style={{ width: 52, height: 52, borderRadius: tokens.radius, backgroundColor: color(tokens.diagramBg) }}
        className="items-center justify-center">
        <Diagram patternId={row.patternId} stroke={color('ink')} accent={color('diagramGear')} size={44} />
      </View>
      <View style={{ gap: 3, paddingTop: 4 }} className="min-w-0 flex-1">
        <ThemedText weight={600} size={17} tone="ink">{row.name}</ThemedText>
        <ThemedText num size={14} tone="inkMuted">{row.sub}</ThemedText>
        {row.note ? (
          <ThemedText size={14} tone="note" style={{ marginTop: 2, lineHeight: 20 }}>{row.note}</ThemedText>
        ) : null}
      </View>
      {row.load ? (
        <ThemedText num numberOfLines={1} weight={800} size={tokens.rowLoadSize} tone="ink" style={{ paddingTop: 8 }}>
          {row.load.value}
          {row.load.unit ? <ThemedText num weight={500} size={13} tone="inkMuted"> {row.load.unit}</ThemedText> : null}
        </ThemedText>
      ) : null}
    </View>
  );
}
