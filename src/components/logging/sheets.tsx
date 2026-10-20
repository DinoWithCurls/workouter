import { Linking, View } from 'react-native';

import { Diagram } from '@/components/diagrams';
import { Button } from '@/components/ui/button';
import { Choice } from '@/components/ui/choice';
import { Sheet } from '@/components/ui/sheet';
import { Txt } from '@/components/ui/txt';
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
  const { color, tokens } = useLook();
  const body = { size: 16, style: { lineHeight: 24 } };
  // A field button on a sheet of its own colour has no edge, so there it takes the strong surface.
  const shape = tokens.fieldBg === tokens.sheetBg ? 'strong' : 'field';
  const { youtube } = pattern;

  return (
    <Sheet visible={visible} title="How to" onClose={onClose}>
      <View style={{ gap: 14 }} className="flex-row items-start">
        <Diagram patternId={pattern.id} stroke={color('ink')} accent={color('diagramGear')} size={64} />
        <Txt {...body} tone="ink" className="flex-1">{pattern.spotIt}</Txt>
      </View>
      {[...romCues, ...pattern.cues].map((cue, i) => (
        <View key={i} className="flex-row">
          <Txt size={16} tone="inkMuted" style={{ lineHeight: 24, width: 20 }}>–</Txt>
          <Txt {...body} tone="note" className="flex-1">{cue}</Txt>
        </View>
      ))}
      {youtube != null && (
        <Button
          variant={shape}
          height={52}
          label="Watch on YouTube ↗"
          onPress={() => Linking.openURL(youtube)}
          accessibilityRole="link"
        />
      )}
    </Sheet>
  );
}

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
  const mark = (label: string, isPlanned: boolean) => (isPlanned ? `${label} · planned` : label);
  const implementChoices = options.map((id) => {
    const copy = equipmentCopy(id, measure);
    return { id, label: mark(copy.label, id === planned), detail: copy.basis };
  });
  const romChoices = romVariants.map((v) => ({ id: v.id, label: mark(v.label, v.id === plannedRom) }));
  const { tokens } = useLook();
  const pick = {
    ringed: true,
    weight: 700,
    size: 16,
    style: { minHeight: 60, paddingVertical: 10, paddingHorizontal: 14, gap: 2, borderRadius: tokens.r },
  };

  return (
    <Sheet visible={visible} title="Equipment" onClose={onClose}>
      <View style={{ gap: 6 }}>
        {options.length > 1 ? (
          <>
            <Txt size={14} tone="inkMuted">Switching is recorded. The weights on offer change with it.</Txt>
            {implementChoices.map((c) => (
              <Choice key={c.id} {...c} {...pick} selected={c.id === implement} onPress={() => onPickImplement(c.id)} />
            ))}
          </>
        ) : null}
        {romChoices.length > 1 ? (
          <>
            <Txt weight={600} size={14} tone="inkMuted" style={{ marginTop: options.length > 1 ? 12 : 0 }}>
              Range of motion
            </Txt>
            {romChoices.map((c) => (
              <Choice key={c.id} {...c} {...pick} selected={c.id === romVariant} onPress={() => onPickRom(c.id)} />
            ))}
          </>
        ) : null}
      </View>
    </Sheet>
  );
}
