import { Pressable, Text, View } from 'react-native';

import { useLook } from '@/theme/look';

/** A number kept to the step's precision, so 80 + 0.5 is 80.5 and never 80.50000000000001. */
const settle = (n: number) => Number(n.toFixed(4));

/**
 * A number changed by − and +, for where the number is small enough to reach in a few
 * taps: bodyweight, days a week, minutes a day. It stops at `min` and `max`. A value
 * outside them (a profile the server kept before these limits) is shown as it is and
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
  const { tokens, color, font } = useLook();
  const clamp = (n: number) => settle(Math.min(max, Math.max(min, n)));
  const button = (sign: -1 | 1) => {
    const disabled = sign < 0 ? value <= min : value >= max;
    return (
      <Pressable
        onPress={() => onChange(clamp(value + sign * step))}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={`${sign < 0 ? 'Less' : 'More'} ${label}`}
        accessibilityState={{ disabled }}
        style={{
          width: 52,
          height: 52,
          borderRadius: tokens.rBtn,
          backgroundColor: color(tokens.fieldBg),
          boxShadow: tokens.chipBd ? `inset 0 0 0 1px ${color('rule')}` : undefined,
          opacity: disabled ? 0.4 : 1,
        }}
        className="items-center justify-center">
        <Text style={{ ...font('num', 700), fontSize: 24, lineHeight: 28, color: color('ink') }}>{sign < 0 ? '−' : '+'}</Text>
      </Pressable>
    );
  };

  return (
    <View style={{ gap: 6 }}>
      <Text style={{ ...font('text', 600), fontSize: 14, color: color('inkMuted') }}>{label}</Text>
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
        <Text
          accessibilityLabel={`${label} ${value}${unit ? ` ${unit}` : ''}`}
          style={{ ...font('num', 800, tokens.numW), fontSize: large ? 34 : 30, color: color('ink') }}>
          {value}
          {unit ? <Text style={{ ...font('text', 500), fontSize: 15, color: color('inkMuted') }}> {unit}</Text> : null}
        </Text>
        {button(1)}
      </View>
    </View>
  );
}
