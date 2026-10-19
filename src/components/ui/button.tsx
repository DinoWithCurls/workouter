import type { ReactNode } from 'react';
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';

import { Txt } from '@/components/ui/txt';
import { useLook } from '@/theme/look';
import type { Paint, Width } from '@/theme/looks';

/**
 * - `primary`: the action colour, for the one thing to press.
 * - `outline`: ringed in `rule`, the quieter way in.
 * - `field`: the look's field colour, like a text field (Ledger rings it).
 * - `strong`: the strong surface, for answers that are all equal.
 * - `quiet`: no fill; a word to tap.
 */
type Variant = 'primary' | 'outline' | 'field' | 'strong' | 'quiet';

/**
 * A button: a label, or `children` for anything more. It draws no press feedback of
 * its own. Layout that differs per place (margins, padding, flex) comes in `style`,
 * which wins over the variant's.
 */
export function Button({
  variant = 'quiet',
  label,
  height,
  weight = 600,
  size = 15,
  width,
  tone,
  style,
  children,
  ...rest
}: Omit<PressableProps, 'style' | 'children'> & {
  variant?: Variant;
  label?: string;
  height?: number;
  /** The label's weight, size, font width and colour. */
  weight?: number;
  size?: number;
  width?: Width;
  tone?: Paint;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
}) {
  const { tokens, color } = useLook();
  const ring = (px: number) => `inset 0 0 0 ${px}px ${color('rule')}`;
  const fill: Record<Variant, ViewStyle> = {
    primary: { backgroundColor: color('action') },
    outline: { boxShadow: ring(1.5) },
    field: { backgroundColor: color(tokens.fieldBg), boxShadow: tokens.chipBd ? ring(1) : undefined },
    strong: { backgroundColor: color('surfaceStrong') },
    quiet: {},
  };
  const quiet = variant === 'quiet';

  return (
    <Pressable
      accessibilityRole="button"
      {...rest}
      style={[
        { height, justifyContent: 'center' },
        !quiet && { alignItems: 'center', borderRadius: tokens.rBtn, ...fill[variant] },
        style,
      ]}>
      {label != null ? (
        <Txt weight={weight} size={size} width={width} tone={tone ?? (variant === 'primary' ? 'actionInk' : 'ink')}>
          {label}
        </Txt>
      ) : (
        children
      )}
    </Pressable>
  );
}
