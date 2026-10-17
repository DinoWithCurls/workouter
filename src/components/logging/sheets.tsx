import { Linking, Pressable, Text, View } from 'react-native';

import { Diagram } from '@/components/diagrams';
import { Sheet } from '@/components/ui/sheet';
import { type ImplementId, type MovementPattern } from '@/data';
import { equipmentCopy, type Measure } from '@/store/logging';
import { useLook } from '@/theme/look';

/** How to: the figure, how to find the machine, form cues, and a video search. */
export function HowToSheet({
  visible,
  onClose,
  pattern,
  romCues,
}: {
  visible: boolean;
  onClose: () => void;
  pattern: MovementPattern;
  romCues: readonly string[];
}) {
  const { tokens, color, font } = useLook();
  const body = { ...font('text', 400), fontSize: 16, lineHeight: 24 };
  const { youtube } = pattern;

  return (
    <Sheet visible={visible} title="How to" onClose={onClose}>
      <View style={{ gap: 14 }} className="flex-row items-start">
        <Diagram patternId={pattern.id} stroke={color('ink')} accent={color('diagramGear')} size={64} />
        <Text style={{ ...body, color: color('ink') }} className="flex-1">
          {pattern.spotIt}
        </Text>
      </View>
      {[...romCues, ...pattern.cues].map((cue, i) => (
        <View key={i} className="flex-row">
          <Text style={{ ...body, width: 20, color: color('inkMuted') }}>–</Text>
          <Text style={{ ...body, color: color('note') }} className="flex-1">
            {cue}
          </Text>
        </View>
      ))}
      {youtube != null && (
        <Pressable
          onPress={() => Linking.openURL(youtube)}
          accessibilityRole="link"
          style={{
            height: 52,
            borderRadius: tokens.rBtn,
            backgroundColor: color(tokens.fieldBg),
            boxShadow: tokens.chipBd ? `inset 0 0 0 1px ${color('rule')}` : undefined,
          }}
          className="items-center justify-center">
          <Text style={{ ...font('text', 600), fontSize: 16, color: color('ink') }}>Watch on YouTube ↗</Text>
        </Pressable>
      )}
    </Sheet>
  );
}

type Choice = { id: string; label: string; detail?: string; planned: boolean };

/**
 * Equipment: the ways this movement can be loaded here, and its range of motion
 * where it has more than one. Picking one closes the sheet; the switch is recorded
 * and the weight moves onto the new equipment's rungs.
 */
export function EquipmentSheet({
  visible,
  onClose,
  implements: options,
  implement,
  planned,
  measure,
  onPickImplement,
  romVariants,
  romVariant,
  plannedRom,
  onPickRom,
}: {
  visible: boolean;
  onClose: () => void;
  implements: ImplementId[];
  implement: ImplementId | undefined;
  planned: ImplementId | undefined;
  measure: Measure;
  onPickImplement: (id: ImplementId) => void;
  romVariants: { id: string; label: string }[];
  romVariant: string | undefined;
  plannedRom: string | undefined;
  onPickRom: (id: string) => void;
}) {
  const { color, font } = useLook();

  const implementChoices: Choice[] = options.map((id) => {
    const copy = equipmentCopy(id, measure);
    return { id, label: copy.label, detail: copy.basis, planned: id === planned };
  });
  const romChoices: Choice[] = romVariants.map((v) => ({ ...v, planned: v.id === plannedRom }));

  return (
    <Sheet visible={visible} title="Equipment" onClose={onClose}>
      <View style={{ gap: 6 }}>
        {options.length > 1 ? (
          <>
            <Text style={{ ...font('text', 400), fontSize: 14, color: color('inkMuted') }}>
              Switching is recorded. The weights on offer change with it.
            </Text>
            {implementChoices.map((c) => (
              <ChoiceRow
                key={c.id}
                choice={c}
                selected={c.id === implement}
                onPress={() => onPickImplement(c.id)}
              />
            ))}
          </>
        ) : null}
        {romChoices.length > 1 ? (
          <>
            <Text
              style={{
                ...font('text', 600),
                fontSize: 14,
                marginTop: options.length > 1 ? 12 : 0,
                color: color('inkMuted'),
              }}>
              Range of motion
            </Text>
            {romChoices.map((c) => (
              <ChoiceRow key={c.id} choice={c} selected={c.id === romVariant} onPress={() => onPickRom(c.id)} />
            ))}
          </>
        ) : null}
      </View>
    </Sheet>
  );
}

function ChoiceRow({ choice, selected, onPress }: { choice: Choice; selected: boolean; onPress: () => void }) {
  const { tokens, color, font } = useLook();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      style={{
        minHeight: 60,
        paddingVertical: 10,
        paddingHorizontal: 14,
        gap: 2,
        borderRadius: tokens.r,
        backgroundColor: selected ? color('surfaceStrong') : 'transparent',
        boxShadow: selected ? undefined : `inset 0 0 0 1px ${color('rule')}`,
      }}
      className="justify-center">
      <Text style={{ ...font('text', 700), fontSize: 16, color: color('ink') }}>
        {choice.label}
        {choice.planned ? ' · planned' : ''}
      </Text>
      {choice.detail ? (
        <Text style={{ ...font('text', 400), fontSize: 14, color: color('inkMuted') }}>{choice.detail}</Text>
      ) : null}
    </Pressable>
  );
}
