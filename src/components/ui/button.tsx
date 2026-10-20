import type { ReactNode } from 'react';
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';

import { Txt } from '@/components/ui/txt';
import { useLook } from '@/theme/look';
import type { Paint, Width } from '@/theme/looks';

/**
 * - `primary`: the action colour, for the one thing to press.
 * - `outline`: ringed in `rule`, the quieter way in.
 * - `field`: the look's field colour, like a text field (Ledger rings it). 52 tall.
 * - `strong`: the strong surface, for answers that are all equal.
 * - `quiet`: no fill; a word to tap. With a `label` it is a text button: 48 tall.
 */
type Variant = 'primary' | 'outline' | 'field' | 'strong' | 'quiet';

/**
 * The sizes shared by cards and footers. `main` is the one action of a card or a
 * screen's footer; `back` is the quieter way back beside it; `inCard` is a small
 * action inside a card.
 */
const KINDS = {
  main: { height: 56, weight: 700, size: 18 },
  back: { height: 56, weight: 600, size: 16, paddingHorizontal: 18 },
  inCard: { height: 44, weight: 600, size: 15, paddingHorizontal: 14 },
} as const;

/** How far a control fades while it can't be pressed. One value for every control. */
const DISABLED = 0.4;

type ButtonProps = Omit<PressableProps, 'style' | 'children'> & {
  variant?: Variant;
  kind?: keyof typeof KINDS;
  label?: string;
  height?: number;
  /** The label's weight, size, font width and colour. */
  weight?: number;
  size?: number;
  width?: Width;
  tone?: Paint;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
};

/**
 * A button: a label, or `children` for anything more. It draws no press feedback of
 * its own, and fades while disabled. Layout that differs per place (margins, padding,
 * flex) comes in `style`, which wins over the variant's.
 */
export function Button({ variant = 'quiet', kind, label, style, children, ...props }: ButtonProps) {
  const { tokens, color } = useLook();
  const quiet = variant === 'quiet';
  const text = quiet && label != null;
  const k: { height?: number; weight?: number; size?: number; paddingHorizontal?: number } = kind ? KINDS[kind] : {};
  const {
    height = k.height ?? (text ? 48 : variant === 'field' ? 52 : undefined),
    weight = k.weight ?? 600,
    size = k.size ?? 15,
    width,
    tone,
    ...rest
  } = props;
  const paddingHorizontal = k.paddingHorizontal ?? (text ? 4 : undefined);
  const ring = (px: number) => `inset 0 0 0 ${px}px ${color('rule')}`;
  const fill: Record<Variant, ViewStyle> = {
    primary: { backgroundColor: color('action') },
    outline: { boxShadow: ring(1.5) },
    field: { backgroundColor: color(tokens.fieldBg), boxShadow: tokens.chipBd ? ring(1) : undefined },
    strong: { backgroundColor: color('surfaceStrong') },
    quiet: {},
  };

  return (
    <Pressable
      accessibilityRole="button"
      {...rest}
      style={[
        { height, paddingHorizontal, justifyContent: 'center' },
        !quiet && { alignItems: 'center', borderRadius: tokens.rBtn, ...fill[variant] },
        rest.disabled && { opacity: DISABLED },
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

/**
 * The screen's one big action (Log set, Complete Day, Resume): as tall as the look
 * makes Log set, in its type, and it presses in to 0.98. `value`, when there is one,
 * sits on the right.
 */
export function BigButton({
  variant = 'primary',
  label,
  value,
  ...rest
}: Omit<PressableProps, 'style' | 'children'> & { variant?: 'primary' | 'strong'; label: string; value?: string }) {
  const { tokens, size } = useLook();
  const reduceMotion = useReducedMotion();
  const scale = useSharedValue(1);
  const pressed = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const press = (to: number) => {
    if (!reduceMotion) scale.set(withTiming(to, { duration: 90 }));
  };
  const text = {
    weight: tokens.logFw,
    width: tokens.logW,
    size: tokens.logFs,
    tone: variant === 'primary' ? 'actionInk' : 'ink',
    numberOfLines: 1,
  } as const;

  return (
    <Animated.View style={pressed}>
      <Button
        variant={variant}
        onPressIn={() => press(0.98)}
        onPressOut={() => press(1)}
        height={size.logH}
        style={{ paddingHorizontal: 22, gap: 12, flexDirection: 'row', justifyContent: value == null ? 'center' : 'space-between' }}
        {...rest}>
        <Txt {...text} className="flex-shrink">{label}</Txt>
        {value != null ? <Txt {...text} num style={{ fontVariant: ['tabular-nums'] }}>{value}</Txt> : null}
      </Button>
    </Animated.View>
  );
}
