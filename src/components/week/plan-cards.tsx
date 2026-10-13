import { Pressable, Text, View } from 'react-native';

import { useLook } from '@/theme/look';

/** A full-width button inside a card: the one thing to press, or the quieter way in. */
function CardButton({ label, onPress, primary = true }: { label: string; onPress: () => void; primary?: boolean }) {
  const { tokens, color, font } = useLook();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={{
        height: 56,
        borderRadius: tokens.rBtn,
        backgroundColor: primary ? color('action') : undefined,
        boxShadow: primary ? undefined : `inset 0 0 0 1.5px ${color('rule')}`,
      }}
      className="items-center justify-center">
      <Text style={{ ...font('text', 700), fontSize: 18, color: color(primary ? 'actionInk' : 'ink') }}>{label}</Text>
    </Pressable>
  );
}

/**
 * What the card for an unplanned day offers: to plan it, to plan it again after it
 * stopped, or, while the planner is on it, its steps. Nothing for a day planned
 * some other way and not yet here.
 */
export function PlanAction({
  state,
  running,
  onPlan,
  onSteps,
}: {
  state: 'none' | 'planning' | 'failed' | 'planned' | 'rest';
  running: boolean;
  onPlan: () => void;
  onSteps: () => void;
}) {
  if (running) return <CardButton label="See the steps" onPress={onSteps} primary={false} />;
  if (state === 'none') return <CardButton label="Plan this day" onPress={onPlan} />;
  if (state === 'failed') return <CardButton label="Try again" onPress={onPlan} />;
  return null;
}

/** Under the strip once the week has no day left to train. Never started by itself. */
export function StartWeekCard({ week, onStart }: { week: number; onStart: () => void }) {
  const { tokens, color, font } = useLook();
  return (
    <View
      style={{
        marginTop: 14,
        paddingVertical: 18,
        paddingHorizontal: 18,
        gap: 12,
        borderRadius: tokens.rL,
        backgroundColor: color(tokens.planBg),
        boxShadow: tokens.chipBd ? `inset 0 0 0 1px ${color('rule')}` : undefined,
      }}>
      <Text style={{ ...font('text', 400), fontSize: 16, lineHeight: 24, color: color('ink') }}>
        {`Week ${week} is done. Start Week ${week + 1} when you're ready.`}
      </Text>
      <CardButton label={`Start Week ${week + 1}`} onPress={onStart} />
    </View>
  );
}
