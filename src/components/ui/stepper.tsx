import { View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Txt } from '@/components/ui/txt';
import { useLook } from '@/theme/look';

/** A number kept to the step's precision, so 80 + 0.5 is 80.5 and never 80.50000000000001. */
const settle = (n: number) => Number(n.toFixed(4));

/**
 * A number changed by − and +, for where the number is small enough to reach in a few
 * taps: bodyweight, days a week, minutes a day. It stops at `min` and `max`. A value
 * outside them (a profile the server holds from outside these limits) is shown as it is and
 * moves back inside on the first tap.
 */
export function Stepper({
  label,
  value,
  onChange,
  min,
  max,
  step = 1,
  unit,
  large = false,
}: {
  label: string;
  value: number;
  onChange: (next: number) => void;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  /** The taller one, 72 with a 34 value, for a step that is only this number. */
  large?: boolean;
}) {
  const { tokens, color } = useLook();
  const clamp = (n: number) => settle(Math.min(max, Math.max(min, n)));
  const button = (sign: -1 | 1) => {
    const disabled = sign < 0 ? value <= min : value >= max;
    return (
      <Button
        variant="field"
        onPress={() => onChange(clamp(value + sign * step))}
        disabled={disabled}
        accessibilityLabel={`${sign < 0 ? 'Less' : 'More'} ${label}`}
        style={{ width: 52 }}>
        <Txt num weight={700} size={24} tone="ink" style={{ lineHeight: 28 }}>{sign < 0 ? '−' : '+'}</Txt>
      </Button>
    );
  };

  return (
    <View style={{ gap: 6 }}>
      <Txt weight={600} size={14} tone="inkMuted">{label}</Txt>
      <View
        style={{
          height: large ? 72 : 64,
          paddingHorizontal: 6,
          borderRadius: tokens.rL,
          backgroundColor: color(tokens.wheelBg),
          // Ringed: in a sheet the look's wheel colour can be the sheet's own.
          borderWidth: 1.5,
          borderColor: color('rule'),
        }}
        className="flex-row items-center justify-between">
        {button(-1)}
        <Txt
          accessibilityLabel={`${label} ${value}${unit ? ` ${unit}` : ''}`}
          num
          weight={800}
          width={tokens.numW}
          size={large ? 34 : 30}
          tone="ink">
          {value}
          {unit ? <Txt weight={500} size={15} tone="inkMuted"> {unit}</Txt> : null}
        </Txt>
        {button(1)}
      </View>
    </View>
  );
}
