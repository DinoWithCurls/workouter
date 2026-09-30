import React from 'react';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';

/**
 * One line-art diagram per movement pattern, drawn instruction-manual style on a
 * shared 120x120 grid: the body in `stroke`, the equipment and the direction of
 * travel in `accent`, so at a glance you can tell what you sit on from what you
 * move. Bundled, never fetched.
 */

type Props = { stroke: string; accent: string };

const BODY = { strokeWidth: 2.5, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, fill: 'none' };
const GEAR = { strokeWidth: 2.5, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, fill: 'none' };
const ARROW = { strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, fill: 'none' };

const Head = ({ cx, cy, stroke, r = 7 }: { cx: number; cy: number; stroke: string; r?: number }) => (
  <Circle cx={cx} cy={cy} r={r} stroke={stroke} {...BODY} />
);

/* ------------------------------------------------------------- shoulders */

const ShoulderPressMachine = ({ stroke, accent }: Props) => (
  <>
    <Head cx={56} cy={44} stroke={stroke} />
    <Path d="M56 51 L56 78" stroke={stroke} {...BODY} />
    <Path d="M56 58 L40 48 L40 32 M56 58 L72 48 L72 32" stroke={stroke} {...BODY} />
    <Path d="M56 78 L44 92 M56 78 L74 78 L74 96" stroke={stroke} {...BODY} />
    <Path d="M32 30 L80 30" stroke={accent} {...GEAR} />
    <Path d="M40 32 L40 26 M72 32 L72 26" stroke={accent} {...GEAR} />
    <Path d="M92 46 L92 24 M86 30 L92 24 L98 30" stroke={accent} {...ARROW} />
    <Path d="M40 78 L40 100 L76 100" stroke={accent} {...GEAR} />
  </>
);

const LateralRaise = ({ stroke, accent }: Props) => (
  <>
    <Head cx={60} cy={30} stroke={stroke} />
    <Path d="M60 37 L60 72 M60 72 L50 100 M60 72 L70 100" stroke={stroke} {...BODY} />
    <Path d="M60 46 L30 46 M60 46 L90 46" stroke={stroke} {...BODY} />
    <Path d="M24 42 L24 50 M36 42 L36 50 M84 42 L84 50 M96 42 L96 50" stroke={accent} {...GEAR} />
    <Path d="M22 74 A 40 40 0 0 1 28 50" stroke={accent} {...ARROW} />
    <Path d="M23 44 L28 50 L22 54" stroke={accent} {...ARROW} />
    <Path d="M98 74 A 40 40 0 0 0 92 50" stroke={accent} {...ARROW} />
    <Path d="M97 44 L92 50 L98 54" stroke={accent} {...ARROW} />
  </>
);

const RearDeltFly = ({ stroke, accent }: Props) => (
  <>
    <Head cx={60} cy={32} stroke={stroke} />
    <Path d="M60 39 L60 74 M60 74 L50 98 M60 74 L70 98" stroke={stroke} {...BODY} />
    <Path d="M60 48 L34 40 M60 48 L86 40" stroke={stroke} {...BODY} />
    <Rect x={44} y={22} width={32} height={8} rx={4} stroke={accent} {...GEAR} />
    <Path d="M30 36 L26 30 M90 36 L94 30" stroke={accent} {...GEAR} />
    <Path d="M28 58 A 34 34 0 0 1 30 44" stroke={accent} {...ARROW} />
    <Path d="M24 46 L30 44 L32 50" stroke={accent} {...ARROW} />
    <Path d="M92 58 A 34 34 0 0 0 90 44" stroke={accent} {...ARROW} />
    <Path d="M96 46 L90 44 L88 50" stroke={accent} {...ARROW} />
  </>
);

const Shrug = ({ stroke, accent }: Props) => (
  <>
    <Head cx={60} cy={34} stroke={stroke} />
    <Path d="M60 41 L60 76 M60 76 L51 100 M60 76 L69 100" stroke={stroke} {...BODY} />
    <Path d="M60 48 L42 50 L42 74 M60 48 L78 50 L78 74" stroke={stroke} {...BODY} />
    <Rect x={34} y={74} width={16} height={9} rx={2} stroke={accent} {...GEAR} />
    <Rect x={70} y={74} width={16} height={9} rx={2} stroke={accent} {...GEAR} />
    <Path d="M26 60 L26 40 M21 45 L26 40 L31 45" stroke={accent} {...ARROW} />
    <Path d="M94 60 L94 40 M89 45 L94 40 L99 45" stroke={accent} {...ARROW} />
  </>
);

/* ------------------------------------------------------------------ back */

const AssistedPullup = ({ stroke, accent }: Props) => (
  <>
    <Path d="M24 20 L96 20" stroke={accent} {...GEAR} />
    <Head cx={60} cy={46} stroke={stroke} />
    <Path d="M60 39 L46 22 M60 39 L74 22" stroke={stroke} {...BODY} />
    <Path d="M60 53 L60 74" stroke={stroke} {...BODY} />
    <Path d="M60 74 L46 84 L46 96 M60 74 L74 84 L74 96" stroke={stroke} {...BODY} />
    <Rect x={38} y={82} width={44} height={8} rx={3} stroke={accent} {...GEAR} />
    <Path d="M100 70 L100 44 M94 50 L100 44 L106 50" stroke={accent} {...ARROW} />
    <Path d="M20 24 L20 100 M100 24 L100 34" stroke={accent} {...GEAR} />
  </>
);

const LatPulldown = ({ stroke, accent }: Props) => (
  <>
    <Path d="M28 18 L92 18" stroke={accent} {...GEAR} />
    <Path d="M60 18 L60 34" stroke={accent} {...GEAR} />
    <Head cx={60} cy={46} stroke={stroke} />
    <Path d="M60 53 L60 78" stroke={stroke} {...BODY} />
    <Path d="M60 58 L40 40 M60 58 L80 40" stroke={stroke} {...BODY} />
    <Path d="M34 36 L86 36" stroke={accent} {...GEAR} />
    <Path d="M60 78 L84 78 L84 98" stroke={stroke} {...BODY} />
    <Path d="M44 78 L44 96" stroke={accent} {...GEAR} />
    <Rect x={70} y={70} width={20} height={7} rx={3} stroke={accent} {...GEAR} />
    <Path d="M102 34 L102 62 M96 56 L102 62 L108 56" stroke={accent} {...ARROW} />
  </>
);

const SeatedCableRow = ({ stroke, accent }: Props) => (
  <>
    <Head cx={68} cy={40} stroke={stroke} />
    <Path d="M68 47 L68 74" stroke={stroke} {...BODY} />
    <Path d="M68 54 L44 56" stroke={stroke} {...BODY} />
    <Path d="M68 74 L36 78 L26 66" stroke={stroke} {...BODY} />
    <Path d="M20 60 L20 84" stroke={accent} {...GEAR} />
    <Path d="M44 56 L38 52 M44 56 L38 60" stroke={accent} {...GEAR} />
    <Path d="M44 56 L20 56" stroke={accent} {...GEAR} />
    <Path d="M56 84 L96 84" stroke={accent} {...GEAR} />
    <Path d="M84 34 L84 62 M96 48 L74 48 M80 42 L74 48 L80 54" stroke={accent} {...ARROW} />
  </>
);

const ChestSupportedRow = ({ stroke, accent }: Props) => (
  <>
    <Path d="M30 96 L58 30" stroke={accent} {...GEAR} />
    <Path d="M26 96 L62 96" stroke={accent} {...GEAR} />
    <Head cx={58} cy={28} stroke={stroke} />
    <Path d="M54 36 L36 78" stroke={stroke} {...BODY} />
    <Path d="M36 78 L34 98 M40 78 L48 98" stroke={stroke} {...BODY} />
    <Path d="M52 42 L74 46 L74 66" stroke={stroke} {...BODY} />
    <Rect x={68} y={64} width={14} height={7} rx={3} stroke={accent} {...GEAR} />
    <Path d="M92 40 L92 70 M86 64 L92 70 L98 64" stroke={accent} {...ARROW} />
  </>
);

const StraightArmPulldown = ({ stroke, accent }: Props) => (
  <>
    <Path d="M24 16 L96 16" stroke={accent} {...GEAR} />
    <Path d="M60 16 L60 30" stroke={accent} {...GEAR} />
    <Head cx={60} cy={40} stroke={stroke} />
    <Path d="M60 47 L60 78 M60 78 L52 100 M60 78 L68 100" stroke={stroke} {...BODY} />
    <Path d="M60 52 L74 34" stroke={stroke} {...BODY} />
    <Path d="M68 30 L82 30" stroke={accent} {...GEAR} />
    <Path d="M92 34 A 34 34 0 0 1 84 66" stroke={accent} {...ARROW} />
    <Path d="M90 60 L84 66 L78 60" stroke={accent} {...ARROW} />
  </>
);

/* ------------------------------------------------------------------ arms */

const BicepCurl = ({ stroke, accent }: Props) => (
  <>
    <Head cx={54} cy={32} stroke={stroke} />
    <Path d="M54 39 L54 74 M54 74 L44 98 M54 74 L64 98" stroke={stroke} {...BODY} />
    <Path d="M54 48 L54 66 L76 58" stroke={stroke} {...BODY} />
    <Rect x={74} y={52} width={16} height={9} rx={2} stroke={accent} {...GEAR} />
    <Path d="M94 66 A 26 26 0 0 1 82 40" stroke={accent} {...ARROW} />
    <Path d="M76 44 L82 40 L86 46" stroke={accent} {...ARROW} />
    <Circle cx={54} cy={66} r={3} stroke={accent} {...GEAR} />
  </>
);

const HammerCurl = ({ stroke, accent }: Props) => (
  <>
    <Head cx={54} cy={32} stroke={stroke} />
    <Path d="M54 39 L54 74 M54 74 L44 98 M54 74 L64 98" stroke={stroke} {...BODY} />
    <Path d="M54 48 L54 66 L76 58" stroke={stroke} {...BODY} />
    <Rect x={78} y={46} width={9} height={18} rx={2} stroke={accent} {...GEAR} />
    <Path d="M94 66 A 26 26 0 0 1 82 40" stroke={accent} {...ARROW} />
    <Path d="M76 44 L82 40 L86 46" stroke={accent} {...ARROW} />
    <Circle cx={54} cy={66} r={3} stroke={accent} {...GEAR} />
  </>
);

const TricepsPushdown = ({ stroke, accent }: Props) => (
  <>
    <Path d="M24 16 L96 16" stroke={accent} {...GEAR} />
    <Path d="M60 16 L60 44" stroke={accent} {...GEAR} />
    <Head cx={54} cy={34} stroke={stroke} />
    <Path d="M54 41 L54 76 M54 76 L45 100 M54 76 L63 100" stroke={stroke} {...BODY} />
    <Path d="M54 50 L58 62 L60 76" stroke={stroke} {...BODY} />
    <Path d="M52 44 L70 44" stroke={accent} {...GEAR} />
    <Circle cx={58} cy={62} r={3} stroke={accent} {...GEAR} />
    <Path d="M86 46 L86 76 M80 70 L86 76 L92 70" stroke={accent} {...ARROW} />
  </>
);

const OverheadTricepsExtension = ({ stroke, accent }: Props) => (
  <>
    <Head cx={58} cy={40} stroke={stroke} />
    <Path d="M58 47 L58 76 M58 76 L48 100 M58 76 L68 100" stroke={stroke} {...BODY} />
    {/* Upper arms stay locked overhead; only the forearms drop behind the head. */}
    <Path d="M58 52 L56 26 L40 42" stroke={stroke} {...BODY} />
    <Circle cx={56} cy={26} r={3} stroke={accent} {...GEAR} />
    <Rect x={30} y={36} width={10} height={16} rx={2} stroke={accent} {...GEAR} />
    <Path d="M42 48 A 30 30 0 0 1 70 24" stroke={accent} {...ARROW} />
    <Path d="M62 22 L70 24 L68 32" stroke={accent} {...ARROW} />
  </>
);

const SingleArmRow = ({ stroke, accent }: Props) => (
  <>
    <Path d="M20 96 L96 96" stroke={accent} {...GEAR} />
    <Path d="M28 96 L28 62 L60 62 L60 96" stroke={accent} {...GEAR} />
    <Head cx={66} cy={40} stroke={stroke} />
    <Path d="M60 44 L36 62" stroke={stroke} {...BODY} />
    <Path d="M36 62 L36 96" stroke={stroke} {...BODY} />
    <Path d="M60 44 L80 60 L82 78" stroke={stroke} {...BODY} />
    <Rect x={78} y={76} width={9} height={16} rx={2} stroke={accent} {...GEAR} />
    <Path d="M96 70 L96 46 M90 52 L96 46 L102 52" stroke={accent} {...ARROW} />
  </>
);

/* ------------------------------------------------------------------ arms */

const InclineCurl = ({ stroke, accent }: Props) => (
  <>
    <Path d="M18 100 L98 100" stroke={accent} {...GEAR} />
    <Path d="M78 96 L40 56" stroke={accent} {...GEAR} />
    <Head cx={35} cy={49} stroke={stroke} />
    <Path d="M41 55 L70 84 L84 98" stroke={stroke} {...BODY} />
    <Path d="M50 65 L48 84 L64 76" stroke={stroke} {...BODY} />
    <Rect x={60} y={68} width={9} height={16} rx={2} stroke={accent} {...GEAR} />
    <Path d="M92 74 A 24 24 0 0 1 76 52" stroke={accent} {...ARROW} />
    <Path d="M70 56 L76 52 L78 58" stroke={accent} {...ARROW} />
  </>
);

const LyingTricepsExtension = ({ stroke, accent }: Props) => (
  <>
    <Path d="M14 90 L100 90" stroke={accent} {...GEAR} />
    <Head cx={22} cy={84} stroke={stroke} />
    <Path d="M29 86 L92 86" stroke={stroke} {...BODY} />
    <Path d="M62 86 L62 54 L48 36" stroke={stroke} {...BODY} />
    <Rect x={40} y={28} width={16} height={9} rx={2} stroke={accent} {...GEAR} />
    <Path d="M62 54 L82 62 M82 62 L74 44 M82 62 L64 68" stroke={accent} {...ARROW} />
  </>
);

const ConcentrationCurl = ({ stroke, accent }: Props) => (
  <>
    <Rect x={20} y={90} width={40} height={9} rx={2} stroke={accent} {...GEAR} />
    <Head cx={50} cy={30} stroke={stroke} />
    <Path d="M50 37 L50 72 M50 72 L38 96 M50 72 L58 96" stroke={stroke} {...BODY} />
    <Path d="M50 46 L46 66 L52 92" stroke={stroke} {...BODY} />
    <Rect x={46} y={86} width={9} height={16} rx={2} stroke={accent} {...GEAR} />
    <Path d="M76 78 A 26 26 0 0 1 64 52" stroke={accent} {...ARROW} />
    <Path d="M58 56 L64 52 L66 58" stroke={accent} {...ARROW} />
  </>
);

const PreacherCurl = ({ stroke, accent }: Props) => (
  <>
    <Path d="M18 100 L98 100" stroke={accent} {...GEAR} />
    <Path d="M30 96 L66 60" stroke={accent} {...GEAR} />
    <Head cx={26} cy={44} stroke={stroke} />
    <Path d="M33 50 L64 78 L84 96" stroke={stroke} {...BODY} />
    <Path d="M46 63 L60 70 L74 62" stroke={stroke} {...BODY} />
    <Rect x={68} y={56} width={16} height={9} rx={2} stroke={accent} {...GEAR} />
    <Path d="M90 66 A 22 22 0 0 1 80 46" stroke={accent} {...ARROW} />
    <Path d="M74 50 L80 46 L82 52" stroke={accent} {...ARROW} />
  </>
);

/* ------------------------------------------------------------------ legs */

const HackSquat = ({ stroke, accent }: Props) => (
  <>
    <Path d="M14 100 L96 100" stroke={accent} {...GEAR} />
    <Path d="M26 96 L72 34" stroke={accent} {...GEAR} />
    <Path d="M34 92 L78 40" stroke={accent} {...GEAR} />
    <Head cx={66} cy={38} stroke={stroke} />
    <Path d="M62 45 L46 66 L46 84" stroke={stroke} {...BODY} />
    <Path d="M46 84 L30 90" stroke={stroke} {...BODY} />
    <Rect x={56} y={28} width={26} height={8} rx={2} stroke={accent} {...GEAR} />
    <Path d="M92 74 L92 50 M86 56 L92 50 L98 56" stroke={accent} {...ARROW} />
  </>
);

const SmithMachineSquat = ({ stroke, accent }: Props) => (
  <>
    <Path d="M28 14 L28 104 M84 14 L84 104" stroke={accent} {...GEAR} />
    <Path d="M22 44 L90 44" stroke={accent} {...GEAR} />
    <Head cx={56} cy={30} stroke={stroke} />
    <Path d="M56 44 L56 66 L48 84 L48 100" stroke={stroke} {...BODY} />
    <Path d="M48 84 L66 84 L66 100" stroke={stroke} {...BODY} />
    <Path d="M100 38 L100 62 M94 56 L100 62 L106 56" stroke={accent} {...ARROW} />
  </>
);

const BarbellBackSquat = ({ stroke, accent }: Props) => (
  <>
    <Path d="M18 40 L94 40" stroke={accent} {...GEAR} />
    <Path d="M24 32 L24 48 M88 32 L88 48" stroke={accent} {...GEAR} />
    <Head cx={56} cy={26} stroke={stroke} />
    <Path d="M56 40 L56 64 L48 82 L48 100" stroke={stroke} {...BODY} />
    <Path d="M48 82 L66 82 L66 100" stroke={stroke} {...BODY} />
    <Path d="M14 74 L34 74" stroke={accent} {...GEAR} />
    <Path d="M78 74 L98 74" stroke={accent} {...GEAR} />
  </>
);

/* ------------------------------------------------------------------ core */

const SeatedCrunch = ({ stroke, accent }: Props) => (
  <>
    <Rect x={30} y={78} width={44} height={9} rx={2} stroke={accent} {...GEAR} />
    <Path d="M78 86 L78 40" stroke={accent} {...GEAR} />
    <Head cx={48} cy={40} stroke={stroke} />
    <Path d="M48 47 L56 66 L52 78" stroke={stroke} {...BODY} />
    <Path d="M52 50 L70 44" stroke={stroke} {...BODY} />
    <Path d="M56 66 L34 74" stroke={stroke} {...BODY} />
    <Path d="M88 44 A 22 22 0 0 1 82 66" stroke={accent} {...ARROW} />
    <Path d="M76 62 L82 66 L80 72" stroke={accent} {...ARROW} />
  </>
);

const StabilityBallCrunch = ({ stroke, accent }: Props) => (
  <>
    <Circle cx={54} cy={70} r={24} stroke={accent} {...GEAR} />
    <Head cx={40} cy={38} stroke={stroke} />
    <Path d="M46 42 L64 52 L74 72 L74 96" stroke={stroke} {...BODY} />
    <Path d="M74 96 L92 96" stroke={stroke} {...BODY} />
    <Path d="M26 52 A 20 20 0 0 1 44 34" stroke={accent} {...ARROW} />
    <Path d="M38 30 L44 34 L42 40" stroke={accent} {...ARROW} />
  </>
);

/* ----------------------------------------------------------------- chest */

const SeatedChestPress = ({ stroke, accent }: Props) => (
  <>
    <Head cx={44} cy={44} stroke={stroke} />
    <Path d="M44 51 L44 78" stroke={stroke} {...BODY} />
    <Path d="M44 56 L66 52 L78 56" stroke={stroke} {...BODY} />
    <Path d="M44 78 L64 88 L64 100" stroke={stroke} {...BODY} />
    <Path d="M30 36 L30 92" stroke={accent} {...GEAR} />
    <Path d="M82 40 L82 68" stroke={accent} {...GEAR} />
    <Path d="M78 52 L88 52" stroke={accent} {...GEAR} />
    <Path d="M96 54 L112 54 M106 48 L112 54 L106 60" stroke={accent} {...ARROW} />
  </>
);

const InclineChestPress = ({ stroke, accent }: Props) => (
  <>
    <Path d="M18 98 L102 98" stroke={accent} {...GEAR} />
    {/* ~40° back pad — an incline, not the near-vertical seat of a shoulder press. */}
    <Path d="M80 92 L36 55" stroke={accent} {...GEAR} />
    <Path d="M62 92 L86 92" stroke={accent} {...GEAR} />
    <Head cx={31} cy={49} stroke={stroke} />
    <Path d="M38 56 L72 86 L88 96" stroke={stroke} {...BODY} />
    {/* Press runs perpendicular to the pad — up and away from the chest. */}
    <Path d="M44 62 L57 53 L70 33" stroke={stroke} {...BODY} />
    <Path d="M64 27 L76 37" stroke={accent} {...GEAR} />
    <Path d="M80 52 L94 30 M92 41 L94 30 L84 34" stroke={accent} {...ARROW} />
  </>
);

const PecDeckFly = ({ stroke, accent }: Props) => (
  <>
    <Head cx={60} cy={30} stroke={stroke} />
    <Path d="M60 37 L60 76 M60 76 L50 98 M60 76 L70 98" stroke={stroke} {...BODY} />
    <Path d="M60 48 L34 44 M60 48 L86 44" stroke={stroke} {...BODY} />
    <Path d="M30 30 L30 54 M90 30 L90 54" stroke={accent} {...GEAR} />
    <Path d="M40 68 A 30 30 0 0 0 56 62" stroke={accent} {...ARROW} />
    <Path d="M56 62 L50 60 M56 62 L52 68" stroke={accent} {...ARROW} />
    <Path d="M80 68 A 30 30 0 0 1 64 62" stroke={accent} {...ARROW} />
    <Path d="M64 62 L70 60 M64 62 L68 68" stroke={accent} {...ARROW} />
  </>
);

const CableCrossover = ({ stroke, accent }: Props) => (
  <>
    <Path d="M16 14 L16 100 M104 14 L104 100" stroke={accent} {...GEAR} />
    <Path d="M16 20 L44 44 M104 20 L76 44" stroke={accent} {...GEAR} />
    <Head cx={60} cy={34} stroke={stroke} />
    <Path d="M60 41 L60 76 M60 76 L51 100 M60 76 L69 100" stroke={stroke} {...BODY} />
    <Path d="M60 50 L44 44 M60 50 L76 44" stroke={stroke} {...BODY} />
    <Path d="M40 66 L54 72 M50 66 L54 72 L48 74" stroke={accent} {...ARROW} />
    <Path d="M80 66 L66 72 M70 66 L66 72 L72 74" stroke={accent} {...ARROW} />
  </>
);

/* ------------------------------------------------------------------ legs */

const LegPress = ({ stroke, accent }: Props) => (
  <>
    <Path d="M12 94 L64 94" stroke={accent} {...GEAR} />
    <Path d="M44 90 L16 66" stroke={accent} {...GEAR} />
    <Head cx={16} cy={58} stroke={stroke} />
    <Path d="M22 62 L48 80" stroke={stroke} {...BODY} />
    {/* Knees bend upward and the legs extend along the 45° sled axis. */}
    <Path d="M48 80 L72 58 L95 43" stroke={stroke} {...BODY} />
    {/* Platform sits square to the push, not along it. */}
    <Path d="M84 32 L106 54" stroke={accent} {...GEAR} />
    <Path d="M76 86 L98 64 M96 73 L98 64 L89 66" stroke={accent} {...ARROW} />
  </>
);

const LegExtension = ({ stroke, accent }: Props) => (
  <>
    <Head cx={38} cy={34} stroke={stroke} />
    <Path d="M38 41 L38 66" stroke={stroke} {...BODY} />
    <Path d="M38 66 L70 66" stroke={stroke} {...BODY} />
    <Path d="M70 66 L94 50" stroke={stroke} {...BODY} />
    <Path d="M24 30 L24 74 L44 74" stroke={accent} {...GEAR} />
    <Path d="M38 74 L38 96 M62 66 L62 96" stroke={accent} {...GEAR} />
    <Rect x={88} y={44} width={14} height={7} rx={3} stroke={accent} {...GEAR} />
    <Path d="M84 88 A 34 34 0 0 1 96 62" stroke={accent} {...ARROW} />
    <Path d="M90 62 L96 62 L96 70" stroke={accent} {...ARROW} />
  </>
);

/** Seated: sitting upright with a pad clamped over the thighs, heels curling
 *  DOWN and back under the seat — not lying face-down. */
const SeatedLegCurl = ({ stroke, accent }: Props) => (
  <>
    <Path d="M22 26 L22 76 L50 76" stroke={accent} {...GEAR} />
    <Path d="M22 100 L58 100" stroke={accent} {...GEAR} />
    <Head cx={32} cy={36} stroke={stroke} />
    <Path d="M32 43 L32 68" stroke={stroke} {...BODY} />
    <Path d="M32 50 L50 58" stroke={stroke} {...BODY} />
    <Path d="M32 68 L68 68" stroke={stroke} {...BODY} />
    <Path d="M68 68 L92 76" stroke={stroke} {...BODY} />
    <Path d="M50 54 L76 54 L76 62 L50 62 Z" stroke={accent} {...GEAR} />
    <Rect x={90} y={72} width={14} height={7} rx={3} stroke={accent} {...GEAR} />
    <Path d="M100 88 A 30 30 0 0 1 78 98" stroke={accent} {...ARROW} />
    <Path d="M85 97 L78 98 L82 91" stroke={accent} {...ARROW} />
  </>
);

/** Pads OUTSIDE the knees, knees driving apart. Mirror image of adduction. */
const HipAbduction = ({ stroke, accent }: Props) => (
  <>
    <Head cx={60} cy={26} stroke={stroke} />
    <Path d="M60 33 L60 58" stroke={stroke} {...BODY} />
    <Path d="M60 58 L36 84 L36 100 M60 58 L84 84 L84 100" stroke={stroke} {...BODY} />
    <Path d="M24 74 L24 98 M96 74 L96 98" stroke={accent} {...GEAR} />
    <Path d="M26 84 L34 84 M94 84 L86 84" stroke={accent} {...GEAR} />
    <Path d="M30 60 L14 60 M20 54 L14 60 L20 66" stroke={accent} {...ARROW} />
    <Path d="M90 60 L106 60 M100 54 L106 60 L100 66" stroke={accent} {...ARROW} />
  </>
);

/** Pads INSIDE the knees, knees squeezing together. Mirror image of abduction. */
const HipAdduction = ({ stroke, accent }: Props) => (
  <>
    <Head cx={60} cy={26} stroke={stroke} />
    <Path d="M60 33 L60 58" stroke={stroke} {...BODY} />
    <Path d="M60 58 L36 84 L36 100 M60 58 L84 84 L84 100" stroke={stroke} {...BODY} />
    <Path d="M48 70 L48 98 M72 70 L72 98" stroke={accent} {...GEAR} />
    <Path d="M46 84 L40 84 M74 84 L80 84" stroke={accent} {...GEAR} />
    <Path d="M14 60 L30 60 M24 54 L30 60 L24 66" stroke={accent} {...ARROW} />
    <Path d="M106 60 L90 60 M96 54 L90 60 L96 66" stroke={accent} {...ARROW} />
  </>
);

const CalfRaise = ({ stroke, accent }: Props) => (
  <>
    <Head cx={60} cy={26} stroke={stroke} />
    <Path d="M60 33 L60 62 M60 62 L52 84 M60 62 L68 84" stroke={stroke} {...BODY} />
    <Path d="M60 40 L44 46 M60 40 L76 46" stroke={stroke} {...BODY} />
    <Path d="M52 84 L46 88 M68 84 L74 88" stroke={stroke} {...BODY} />
    <Path d="M30 88 L90 88 L90 98 L30 98 Z" stroke={accent} {...GEAR} />
    <Path d="M100 76 L100 52 M94 58 L100 52 L106 58" stroke={accent} {...ARROW} />
  </>
);

/** Seated: the giveaway is the bent knee and the pad across the thigh. */
const SeatedCalfRaise = ({ stroke, accent }: Props) => (
  <>
    <Head cx={44} cy={30} stroke={stroke} />
    <Path d="M44 37 L44 66" stroke={stroke} {...BODY} />
    <Path d="M44 50 L62 56" stroke={stroke} {...BODY} />
    <Path d="M44 66 L78 66 L78 88" stroke={stroke} {...BODY} />
    <Path d="M78 88 L88 92" stroke={stroke} {...BODY} />
    <Path d="M26 66 L26 96 L44 96" stroke={accent} {...GEAR} />
    <Path d="M60 56 L84 56 L84 62 L60 62 Z" stroke={accent} {...GEAR} />
    <Path d="M70 96 L96 96" stroke={accent} {...GEAR} />
    <Path d="M104 86 L104 62 M98 68 L104 62 L110 68" stroke={accent} {...ARROW} />
  </>
);

const GobletSquat = ({ stroke, accent }: Props) => (
  <>
    <Head cx={54} cy={26} stroke={stroke} />
    <Path d="M54 33 L54 58" stroke={stroke} {...BODY} />
    <Path d="M54 58 L40 76 L40 98 M54 58 L70 76 L70 98" stroke={stroke} {...BODY} />
    <Path d="M54 42 L68 42" stroke={stroke} {...BODY} />
    <Rect x={66} y={32} width={9} height={20} rx={2} stroke={accent} {...GEAR} />
    <Path d="M92 40 L92 76 M86 70 L92 76 L98 70" stroke={accent} {...ARROW} />
    <Path d="M26 98 L94 98" stroke={accent} {...GEAR} />
  </>
);

const RomanianDeadlift = ({ stroke, accent }: Props) => (
  <>
    <Head cx={38} cy={30} stroke={stroke} />
    <Path d="M42 35 L64 54" stroke={stroke} {...BODY} />
    <Path d="M64 54 L60 78 L60 98" stroke={stroke} {...BODY} />
    <Path d="M64 54 L44 62 L34 92" stroke={stroke} {...BODY} />
    <Rect x={28} y={88} width={9} height={16} rx={2} stroke={accent} {...GEAR} />
    <Path d="M60 78 L92 74 M84 68 L92 74 L86 80" stroke={accent} {...ARROW} />
  </>
);

const HipThrust = ({ stroke, accent }: Props) => (
  <>
    <Rect x={12} y={30} width={16} height={9} rx={2} stroke={accent} {...GEAR} />
    <Head cx={20} cy={44} stroke={stroke} />
    <Path d="M20 51 L54 78" stroke={stroke} {...BODY} />
    <Path d="M54 78 L86 66" stroke={stroke} {...BODY} />
    <Path d="M86 66 L86 96" stroke={stroke} {...BODY} />
    <Path d="M86 96 L100 96" stroke={stroke} {...BODY} />
    <Rect x={48} y={72} width={12} height={7} rx={2} stroke={accent} {...GEAR} />
    <Path d="M54 78 L54 50 M48 58 L54 50 L60 58" stroke={accent} {...ARROW} />
  </>
);

/* ------------------------------------------------------------------ core */

const CableCrunch = ({ stroke, accent }: Props) => (
  <>
    <Path d="M24 14 L96 14" stroke={accent} {...GEAR} />
    <Path d="M60 14 L60 34" stroke={accent} {...GEAR} />
    <Head cx={58} cy={44} stroke={stroke} />
    <Path d="M58 51 L56 72" stroke={stroke} {...BODY} />
    <Path d="M56 72 L38 84 L58 90" stroke={stroke} {...BODY} />
    <Path d="M50 36 L68 36" stroke={accent} {...GEAR} />
    <Path d="M58 38 L54 50" stroke={stroke} {...BODY} />
    <Path d="M34 92 L86 92" stroke={accent} {...GEAR} />
    <Path d="M86 44 A 34 34 0 0 1 80 74" stroke={accent} {...ARROW} />
    <Path d="M86 70 L80 74 L74 70" stroke={accent} {...ARROW} />
  </>
);

const Plank = ({ stroke, accent }: Props) => (
  <>
    <Head cx={26} cy={48} stroke={stroke} />
    <Path d="M33 52 L90 66" stroke={stroke} {...BODY} />
    <Path d="M30 54 L26 72 L44 72" stroke={stroke} {...BODY} />
    <Path d="M90 66 L98 84" stroke={stroke} {...BODY} />
    <Path d="M14 84 L106 84" stroke={accent} {...GEAR} />
    <Path d="M30 40 L96 54" stroke={accent} strokeDasharray="4 5" {...ARROW} />
  </>
);

const SidePlank = ({ stroke, accent }: Props) => (
  <>
    <Head cx={28} cy={44} stroke={stroke} />
    <Path d="M35 48 L92 74" stroke={stroke} {...BODY} />
    <Path d="M32 50 L30 72 L48 72" stroke={stroke} {...BODY} />
    <Path d="M32 40 L34 20" stroke={stroke} {...BODY} />
    <Path d="M92 74 L100 84" stroke={stroke} {...BODY} />
    <Path d="M14 86 L106 86" stroke={accent} {...GEAR} />
    <Path d="M34 36 L98 62" stroke={accent} strokeDasharray="4 5" {...ARROW} />
  </>
);

const DeadBug = ({ stroke, accent }: Props) => (
  <>
    <Path d="M20 96 L100 96" stroke={accent} {...GEAR} />
    <Head cx={40} cy={90} stroke={stroke} />
    <Path d="M46 92 L84 92" stroke={stroke} {...BODY} />
    <Path d="M84 92 L92 78 M84 92 L94 68" stroke={stroke} {...BODY} />
    <Path d="M52 90 L40 66 M52 90 L36 54" stroke={stroke} {...BODY} />
    <Path d="M36 54 L26 44 M26 44 L32 40 M26 44 L30 50" stroke={accent} {...ARROW} />
    <Path d="M94 68 L104 62 M104 62 L98 58 M104 62 L102 68" stroke={accent} {...ARROW} />
  </>
);

const PallofPress = ({ stroke, accent }: Props) => (
  <>
    <Path d="M18 20 L18 100" stroke={accent} {...GEAR} />
    <Path d="M18 46 L18 54 M18 60 L18 68" stroke={accent} {...GEAR} />
    <Head cx={54} cy={40} stroke={stroke} />
    <Path d="M54 47 L54 78 M54 78 L44 100 M54 78 L64 100" stroke={stroke} {...BODY} />
    <Path d="M54 56 L34 60 M54 56 L88 56" stroke={stroke} {...BODY} />
    <Rect x={26} y={54} width={10} height={9} rx={2} stroke={accent} {...GEAR} />
    <Path d="M22 58 L34 58 M28 52 L34 58 L28 64" stroke={accent} {...ARROW} />
    <Path d="M92 56 L82 56 M86 50 L92 56 L86 62" stroke={accent} strokeDasharray="4 5" {...ARROW} />
  </>
);

const TreadmillInclineWalk = ({ stroke, accent }: Props) => (
  <>
    <Path d="M14 94 L96 44" stroke={accent} {...GEAR} />
    <Path d="M14 94 L96 94 L96 44" stroke={accent} strokeDasharray="4 5" {...GEAR} />
    <Head cx={54} cy={40} stroke={stroke} />
    <Path d="M54 47 L52 68" stroke={stroke} {...BODY} />
    <Path d="M52 68 L40 82 M52 68 L66 76" stroke={stroke} {...BODY} />
    <Path d="M54 54 L44 62 M54 54 L66 50" stroke={stroke} {...BODY} />
    <Path d="M74 34 L92 24 M84 22 L92 24 L90 32" stroke={accent} {...ARROW} />
  </>
);

/* ------------------------------------------------- chest: on a flat bench */

/* These four share the same lying figure. What separates them at a glance is
   what is over the chest: rails, a free bar, two dumbbells, or open arms. */

const SmithMachineBenchPress = ({ stroke, accent }: Props) => (
  <>
    <Path d="M18 12 L18 104 M102 12 L102 104" stroke={accent} {...GEAR} />
    <Path d="M26 94 L96 94" stroke={accent} {...GEAR} />
    <Head cx={34} cy={88} stroke={stroke} />
    <Path d="M41 90 L88 90 L94 102" stroke={stroke} {...BODY} />
    <Path d="M58 90 L48 70 L58 56" stroke={stroke} {...BODY} />
    <Path d="M18 56 L102 56" stroke={accent} {...GEAR} />
    {/* Catch hooks either side — the reason a failed rep here cannot trap you. */}
    <Path d="M12 66 L18 66 M102 66 L108 66" stroke={accent} {...GEAR} />
    <Path d="M110 76 L110 48 M105 54 L110 48 L115 54" stroke={accent} {...ARROW} />
  </>
);

const BarbellBenchPress = ({ stroke, accent }: Props) => (
  <>
    <Path d="M14 92 L100 92" stroke={accent} {...GEAR} />
    {/* Rack upright and the safety pin — never press this alone without it. */}
    <Path d="M16 34 L16 92" stroke={accent} {...GEAR} />
    <Path d="M10 72 L32 72" stroke={accent} {...GEAR} />
    <Head cx={28} cy={86} stroke={stroke} />
    <Path d="M35 88 L88 88 L96 100" stroke={stroke} {...BODY} />
    <Path d="M58 88 L48 68 L58 54" stroke={stroke} {...BODY} />
    <Path d="M28 54 L88 54" stroke={accent} {...GEAR} />
    <Path d="M34 46 L34 62 M82 46 L82 62" stroke={accent} {...GEAR} />
    <Path d="M104 78 L104 48 M98 54 L104 48 L110 54" stroke={accent} {...ARROW} />
  </>
);

const DumbbellBenchPress = ({ stroke, accent }: Props) => (
  <>
    <Path d="M14 92 L100 92" stroke={accent} {...GEAR} />
    <Head cx={26} cy={86} stroke={stroke} />
    <Path d="M33 88 L88 88 L96 100" stroke={stroke} {...BODY} />
    <Path d="M56 88 L46 68 L56 56" stroke={stroke} {...BODY} />
    <Rect x={48} y={46} width={18} height={9} rx={2} stroke={accent} {...GEAR} />
    <Path d="M84 74 L84 48 M78 54 L84 48 L90 54" stroke={accent} {...ARROW} />
  </>
);

/** Drawn from the foot end: the only way to show both arms opening out. */
const DumbbellFly = ({ stroke, accent }: Props) => (
  <>
    <Rect x={48} y={38} width={24} height={68} rx={4} stroke={accent} {...GEAR} />
    <Head cx={60} cy={26} stroke={stroke} />
    <Path d="M60 46 L32 40 M60 46 L88 40" stroke={stroke} {...BODY} />
    <Rect x={18} y={34} width={16} height={9} rx={2} stroke={accent} {...GEAR} />
    <Rect x={86} y={34} width={16} height={9} rx={2} stroke={accent} {...GEAR} />
    <Path d="M34 64 A 28 28 0 0 0 54 58" stroke={accent} {...ARROW} />
    <Path d="M54 58 L48 56 M54 58 L50 64" stroke={accent} {...ARROW} />
    <Path d="M86 64 A 28 28 0 0 1 66 58" stroke={accent} {...ARROW} />
    <Path d="M66 58 L72 56 M66 58 L70 64" stroke={accent} {...ARROW} />
  </>
);

const MachineBenchPress = ({ stroke, accent }: Props) => (
  <>
    <Path d="M14 100 L104 100" stroke={accent} {...GEAR} />
    <Path d="M76 96 L38 66" stroke={accent} {...GEAR} />
    <Path d="M58 96 L84 96" stroke={accent} {...GEAR} />
    <Head cx={33} cy={60} stroke={stroke} />
    <Path d="M40 67 L72 92 L86 98" stroke={stroke} {...BODY} />
    <Path d="M46 73 L62 64 L78 48" stroke={stroke} {...BODY} />
    <Path d="M72 42 L86 52" stroke={accent} {...GEAR} />
    {/* Plate on the horn — this one is loaded by hand, not by a pin. */}
    <Circle cx={100} cy={84} r={11} stroke={accent} {...GEAR} />
    <Path d="M84 68 L98 46 M96 57 L98 46 L88 49" stroke={accent} {...ARROW} />
  </>
);

const PushUp = ({ stroke, accent }: Props) => (
  <>
    <Path d="M14 90 L106 90" stroke={accent} {...GEAR} />
    <Head cx={26} cy={54} stroke={stroke} />
    <Path d="M33 58 L92 72 L100 86" stroke={stroke} {...BODY} />
    <Path d="M34 60 L26 76 L38 88" stroke={stroke} {...BODY} />
    <Path d="M62 74 L62 48 M56 54 L62 48 L68 54" stroke={accent} {...ARROW} />
  </>
);

/* ---------------------------------------------- back: bars and bodyweight */

/** The assisted version's twin, minus the knee platform — that absence is the
 *  whole difference between the two. */
const PullUp = ({ stroke, accent }: Props) => (
  <>
    <Path d="M20 20 L100 20" stroke={accent} {...GEAR} />
    <Head cx={60} cy={46} stroke={stroke} />
    <Path d="M60 39 L46 22 M60 39 L74 22" stroke={stroke} {...BODY} />
    <Path d="M60 53 L60 82" stroke={stroke} {...BODY} />
    <Path d="M60 82 L50 100 M60 82 L70 100" stroke={stroke} {...BODY} />
    <Path d="M100 74 L100 44 M94 50 L100 44 L106 50" stroke={accent} {...ARROW} />
  </>
);

const BarbellBentOverRow = ({ stroke, accent }: Props) => (
  <>
    <Path d="M16 104 L104 104" stroke={accent} {...GEAR} />
    <Head cx={30} cy={36} stroke={stroke} />
    <Path d="M36 40 L72 62" stroke={stroke} {...BODY} />
    <Path d="M72 62 L70 86 L74 102" stroke={stroke} {...BODY} />
    <Path d="M38 46 L44 76" stroke={stroke} {...BODY} />
    <Path d="M24 76 L64 76" stroke={accent} {...GEAR} />
    <Path d="M30 68 L30 84 M58 68 L58 84" stroke={accent} {...GEAR} />
    {/* Dashed line is the flat back — the thing this movement is asking for. */}
    <Path d="M32 32 L76 58" stroke={accent} strokeDasharray="4 5" {...ARROW} />
    <Path d="M88 84 L88 58 M82 64 L88 58 L94 64" stroke={accent} {...ARROW} />
  </>
);

const TBarRow = ({ stroke, accent }: Props) => (
  <>
    <Path d="M14 102 L106 102" stroke={accent} {...GEAR} />
    <Path d="M102 100 L34 76" stroke={accent} {...GEAR} />
    <Circle cx={44} cy={80} r={11} stroke={accent} {...GEAR} />
    <Path d="M58 42 L80 70" stroke={accent} {...GEAR} />
    <Head cx={52} cy={34} stroke={stroke} />
    <Path d="M57 41 L80 70 L78 94" stroke={stroke} {...BODY} />
    <Path d="M60 48 L48 68" stroke={stroke} {...BODY} />
    <Path d="M26 66 L34 46 M26 55 L34 46 L36 56" stroke={accent} {...ARROW} />
  </>
);

const BackExtension = ({ stroke, accent }: Props) => (
  <>
    <Path d="M14 102 L104 102" stroke={accent} {...GEAR} />
    <Path d="M34 100 L66 58" stroke={accent} {...GEAR} />
    <Path d="M56 50 L74 62" stroke={accent} {...GEAR} />
    <Circle cx={88} cy={80} r={7} stroke={accent} {...GEAR} />
    <Head cx={30} cy={40} stroke={stroke} />
    <Path d="M37 44 L64 58" stroke={stroke} {...BODY} />
    <Path d="M64 58 L86 76" stroke={stroke} {...BODY} />
    {/* Dashed: the hinged-down start. You come up to straight and stop. */}
    <Path d="M40 58 L60 68" stroke={accent} strokeDasharray="4 5" {...ARROW} />
    <Path d="M22 74 A 28 28 0 0 1 30 50" stroke={accent} {...ARROW} />
    <Path d="M24 52 L30 50 L34 56" stroke={accent} {...ARROW} />
  </>
);

const Deadlift = ({ stroke, accent }: Props) => (
  <>
    <Path d="M12 104 L108 104" stroke={accent} {...GEAR} />
    <Circle cx={34} cy={84} r={17} stroke={accent} {...GEAR} />
    <Path d="M34 84 L86 84" stroke={accent} {...GEAR} />
    <Head cx={76} cy={34} stroke={stroke} />
    <Path d="M74 42 L84 62" stroke={stroke} {...BODY} />
    <Path d="M84 62 L82 84 L86 104" stroke={stroke} {...BODY} />
    <Path d="M74 46 L70 82" stroke={stroke} {...BODY} />
    <Path d="M102 80 L102 50 M96 56 L102 50 L108 56" stroke={accent} {...ARROW} />
  </>
);

/* ------------------------------------------ shoulders: overhead and cables */

const FacePull = ({ stroke, accent }: Props) => (
  <>
    <Path d="M18 14 L18 100" stroke={accent} {...GEAR} />
    {/* Rope set at face height — the whole point of the movement. */}
    <Path d="M18 44 L40 44" stroke={accent} {...GEAR} />
    <Path d="M40 40 L34 36 M40 48 L34 52" stroke={accent} {...GEAR} />
    <Head cx={62} cy={44} stroke={stroke} />
    <Path d="M62 51 L62 80 M62 80 L54 100 M62 80 L70 100" stroke={stroke} {...BODY} />
    <Path d="M62 54 L48 44 L40 44" stroke={stroke} {...BODY} />
    <Path d="M34 64 L54 64 M48 58 L54 64 L48 70" stroke={accent} {...ARROW} />
  </>
);

const BarbellOverheadPress = ({ stroke, accent }: Props) => (
  <>
    <Head cx={56} cy={44} stroke={stroke} />
    <Path d="M56 51 L56 80 M56 80 L48 100 M56 80 L64 100" stroke={stroke} {...BODY} />
    <Path d="M56 58 L42 44 L46 26 M56 58 L70 44 L66 26" stroke={stroke} {...BODY} />
    <Path d="M28 24 L84 24" stroke={accent} {...GEAR} />
    <Path d="M34 16 L34 32 M78 16 L78 32" stroke={accent} {...GEAR} />
    <Path d="M98 58 L98 28 M92 34 L98 28 L104 34" stroke={accent} {...ARROW} />
  </>
);

const DumbbellShoulderPress = ({ stroke, accent }: Props) => (
  <>
    <Head cx={58} cy={42} stroke={stroke} />
    <Path d="M58 49 L58 78 M58 78 L50 100 M58 78 L66 100" stroke={stroke} {...BODY} />
    <Path d="M58 56 L40 46 L44 28 M58 56 L76 46 L72 28" stroke={stroke} {...BODY} />
    <Rect x={34} y={20} width={18} height={9} rx={2} stroke={accent} {...GEAR} />
    <Rect x={64} y={20} width={18} height={9} rx={2} stroke={accent} {...GEAR} />
    <Path d="M98 58 L98 30 M92 36 L98 30 L104 36" stroke={accent} {...ARROW} />
  </>
);

const FrontRaise = ({ stroke, accent }: Props) => (
  <>
    <Head cx={44} cy={32} stroke={stroke} />
    <Path d="M44 39 L44 76 M44 76 L36 100 M44 76 L52 100" stroke={stroke} {...BODY} />
    <Path d="M44 48 L76 48" stroke={stroke} {...BODY} />
    <Rect x={74} y={44} width={16} height={9} rx={2} stroke={accent} {...GEAR} />
    {/* Dashed: where it starts. Arms stay straight the whole way up. */}
    <Path d="M44 50 L52 76" stroke={accent} strokeDasharray="4 5" {...ARROW} />
    <Path d="M76 84 A 34 34 0 0 1 88 58" stroke={accent} {...ARROW} />
    <Path d="M81 58 L88 56 L90 64" stroke={accent} {...ARROW} />
  </>
);

const UprightRow = ({ stroke, accent }: Props) => (
  <>
    <Head cx={58} cy={30} stroke={stroke} />
    <Path d="M58 37 L58 74 M58 74 L50 100 M58 74 L66 100" stroke={stroke} {...BODY} />
    {/* Elbows above the hands, and the bar stops at the lower chest. */}
    <Path d="M58 46 L38 50 L52 62 M58 46 L78 50 L64 62" stroke={stroke} {...BODY} />
    <Path d="M40 62 L76 62" stroke={accent} {...GEAR} />
    <Path d="M46 54 L46 70 M70 54 L70 70" stroke={accent} {...GEAR} />
    <Path d="M92 86 L92 60 M86 66 L92 60 L98 66" stroke={accent} {...ARROW} />
  </>
);

/* ---------------------------------------------------- arms: assisted frame */

const Dip = ({ stroke, accent }: Props) => (
  <>
    <Path d="M24 40 L24 100 M96 40 L96 100" stroke={accent} {...GEAR} />
    <Path d="M24 46 L46 46 M74 46 L96 46" stroke={accent} {...GEAR} />
    <Head cx={60} cy={34} stroke={stroke} />
    <Path d="M60 41 L60 72" stroke={stroke} {...BODY} />
    <Path d="M60 48 L52 62 L44 46 M60 48 L68 62 L76 46" stroke={stroke} {...BODY} />
    <Path d="M60 72 L52 90 L64 96" stroke={stroke} {...BODY} />
    {/* Same knee pad as the assisted pull-up — it is the same machine. */}
    <Rect x={46} y={88} width={26} height={8} rx={3} stroke={accent} {...GEAR} />
    <Path d="M108 74 L108 48 M102 54 L108 48 L114 54" stroke={accent} {...ARROW} />
  </>
);

/* ------------------------------------------------------------- forearms */

const WristCurlMachine = ({ stroke, accent }: Props) => (
  <>
    <Path d="M22 76 L22 100 L60 100" stroke={accent} {...GEAR} />
    <Rect x={26} y={62} width={54} height={9} rx={2} stroke={accent} {...GEAR} />
    <Head cx={36} cy={30} stroke={stroke} />
    <Path d="M36 37 L36 60" stroke={stroke} {...BODY} />
    <Path d="M36 46 L44 60 L72 60" stroke={stroke} {...BODY} />
    <Path d="M72 60 L84 68" stroke={stroke} {...BODY} />
    <Rect x={84} y={64} width={14} height={7} rx={3} stroke={accent} {...GEAR} />
    <Path d="M106 78 A 20 20 0 0 1 100 58" stroke={accent} {...ARROW} />
    <Path d="M94 62 L100 58 L104 64" stroke={accent} {...ARROW} />
  </>
);

/** Forearms pinned along the thighs; only the hands move. */
const WristCurl = ({ stroke, accent }: Props) => (
  <>
    <Rect x={20} y={76} width={44} height={9} rx={2} stroke={accent} {...GEAR} />
    <Head cx={40} cy={28} stroke={stroke} />
    <Path d="M40 35 L40 62" stroke={stroke} {...BODY} />
    <Path d="M40 62 L74 62 L74 90" stroke={stroke} {...BODY} />
    <Path d="M46 56 L72 56" stroke={stroke} {...BODY} />
    <Rect x={74} y={58} width={16} height={9} rx={2} stroke={accent} {...GEAR} />
    <Path d="M100 76 A 18 18 0 0 1 94 56" stroke={accent} {...ARROW} />
    <Path d="M88 60 L94 56 L98 62" stroke={accent} {...ARROW} />
  </>
);

/** The tick marks on TOP of the bar are the knuckles — palms face down. */
const ReverseCurl = ({ stroke, accent }: Props) => (
  <>
    <Head cx={54} cy={32} stroke={stroke} />
    <Path d="M54 39 L54 74 M54 74 L44 98 M54 74 L64 98" stroke={stroke} {...BODY} />
    <Path d="M54 48 L54 66 L74 58" stroke={stroke} {...BODY} />
    <Rect x={72} y={54} width={20} height={7} rx={2} stroke={accent} {...GEAR} />
    <Path d="M77 48 L77 54 M82 48 L82 54 M87 48 L87 54" stroke={accent} {...GEAR} />
    <Path d="M100 70 A 26 26 0 0 1 88 44" stroke={accent} {...ARROW} />
    <Path d="M82 48 L88 44 L92 50" stroke={accent} {...ARROW} />
    <Circle cx={54} cy={66} r={3} stroke={accent} {...GEAR} />
  </>
);

const FarmersWalk = ({ stroke, accent }: Props) => (
  <>
    <Path d="M16 102 L104 102" stroke={accent} {...GEAR} />
    <Head cx={54} cy={28} stroke={stroke} />
    <Path d="M54 35 L54 70" stroke={stroke} {...BODY} />
    <Path d="M54 70 L42 96 M54 70 L68 92 L74 100" stroke={stroke} {...BODY} />
    <Path d="M54 42 L42 66 M54 42 L68 64" stroke={stroke} {...BODY} />
    <Rect x={34} y={64} width={16} height={9} rx={2} stroke={accent} {...GEAR} />
    <Rect x={62} y={62} width={16} height={9} rx={2} stroke={accent} {...GEAR} />
    <Path d="M84 40 L104 40 M98 34 L104 40 L98 46" stroke={accent} {...ARROW} />
  </>
);

/* ------------------------------------------------------ legs: one at a time */

const BulgarianSplitSquat = ({ stroke, accent }: Props) => (
  <>
    <Path d="M14 102 L106 102" stroke={accent} {...GEAR} />
    <Rect x={72} y={72} width={32} height={9} rx={2} stroke={accent} {...GEAR} />
    <Head cx={44} cy={30} stroke={stroke} />
    <Path d="M44 37 L44 66" stroke={stroke} {...BODY} />
    <Path d="M44 48 L52 66" stroke={stroke} {...BODY} />
    <Path d="M44 66 L40 84 L40 102" stroke={stroke} {...BODY} />
    <Path d="M44 66 L64 82 L78 74" stroke={stroke} {...BODY} />
    <Path d="M94 44 L94 66 M88 60 L94 66 L100 60" stroke={accent} {...ARROW} />
  </>
);

const WalkingLunge = ({ stroke, accent }: Props) => (
  <>
    <Path d="M14 102 L106 102" stroke={accent} {...GEAR} />
    <Head cx={50} cy={28} stroke={stroke} />
    <Path d="M50 35 L50 64" stroke={stroke} {...BODY} />
    <Path d="M50 46 L44 66" stroke={stroke} {...BODY} />
    <Path d="M50 64 L70 82 L70 102" stroke={stroke} {...BODY} />
    <Path d="M50 64 L34 84 L26 100" stroke={stroke} {...BODY} />
    {/* The back knee drops; the front knee does not travel forward. */}
    <Path d="M34 86 L34 98 M30 94 L34 98 L38 94" stroke={accent} {...ARROW} />
    <Path d="M86 44 L104 44 M98 38 L104 44 L98 50" stroke={accent} {...ARROW} />
  </>
);

const StepUp = ({ stroke, accent }: Props) => (
  <>
    <Path d="M14 102 L106 102" stroke={accent} {...GEAR} />
    <Path d="M62 102 L62 74 L100 74 L100 102" stroke={accent} {...GEAR} />
    <Head cx={40} cy={30} stroke={stroke} />
    <Path d="M40 37 L40 66" stroke={stroke} {...BODY} />
    <Path d="M40 48 L48 64" stroke={stroke} {...BODY} />
    <Path d="M40 66 L58 76 L72 74" stroke={stroke} {...BODY} />
    <Path d="M40 66 L36 86 L32 102" stroke={stroke} {...BODY} />
    <Path d="M88 62 L88 38 M82 44 L88 38 L94 44" stroke={accent} {...ARROW} />
  </>
);

/* ------------------------------------------------- core: captain's chair */

const HangingKneeRaise = ({ stroke, accent }: Props) => (
  <>
    <Path d="M28 16 L28 100" stroke={accent} {...GEAR} />
    <Rect x={28} y={40} width={12} height={30} rx={3} stroke={accent} {...GEAR} />
    <Path d="M40 46 L72 46" stroke={accent} {...GEAR} />
    <Head cx={48} cy={30} stroke={stroke} />
    <Path d="M48 37 L48 74" stroke={stroke} {...BODY} />
    <Path d="M48 44 L62 46 L62 34" stroke={stroke} {...BODY} />
    <Path d="M48 74 L74 66 L80 88" stroke={stroke} {...BODY} />
    <Path d="M92 92 A 28 28 0 0 1 88 62" stroke={accent} {...ARROW} />
    <Path d="M82 66 L88 62 L93 68" stroke={accent} {...ARROW} />
  </>
);

/* --------------------------------------------------------------- cardio */

const StationaryCycle = ({ stroke, accent }: Props) => (
  <>
    <Path d="M18 102 L92 102" stroke={accent} {...GEAR} />
    <Circle cx={30} cy={86} r={12} stroke={accent} {...GEAR} />
    <Path d="M30 86 L58 86 L58 60" stroke={accent} {...GEAR} />
    <Path d="M48 58 L70 58" stroke={accent} {...GEAR} />
    <Path d="M30 86 L30 42" stroke={accent} {...GEAR} />
    <Path d="M20 40 L42 40" stroke={accent} {...GEAR} />
    <Circle cx={52} cy={88} r={7} stroke={accent} {...GEAR} />
    <Head cx={62} cy={32} stroke={stroke} />
    <Path d="M62 39 L58 58" stroke={stroke} {...BODY} />
    <Path d="M60 44 L38 42" stroke={stroke} {...BODY} />
    <Path d="M58 58 L48 78 L54 90" stroke={stroke} {...BODY} />
    <Path d="M68 94 A 16 16 0 0 1 52 100" stroke={accent} {...ARROW} />
    <Path d="M58 96 L52 100 L54 93" stroke={accent} {...ARROW} />
  </>
);

const Elliptical = ({ stroke, accent }: Props) => (
  <>
    <Path d="M18 102 L102 102" stroke={accent} {...GEAR} />
    <Circle cx={28} cy={84} r={12} stroke={accent} {...GEAR} />
    <Path d="M28 84 L92 96" stroke={accent} {...GEAR} />
    <Head cx={60} cy={36} stroke={stroke} />
    <Path d="M60 43 L60 70" stroke={stroke} {...BODY} />
    <Path d="M60 50 L48 58 M60 50 L74 44" stroke={stroke} {...BODY} />
    {/* The handles swing with the feet — that is what an elliptical is. */}
    <Path d="M48 58 L38 38 M74 44 L84 26" stroke={accent} {...GEAR} />
    <Path d="M60 70 L50 86 M60 70 L74 90" stroke={stroke} {...BODY} />
    <Path d="M50 96 A 20 12 0 0 1 84 92" stroke={accent} {...ARROW} />
    <Path d="M78 88 L84 92 L80 98" stroke={accent} {...ARROW} />
  </>
);

const Rower = ({ stroke, accent }: Props) => (
  <>
    <Path d="M30 94 L104 94" stroke={accent} {...GEAR} />
    <Circle cx={24} cy={78} r={11} stroke={accent} {...GEAR} />
    <Path d="M24 78 L48 78" stroke={accent} {...GEAR} />
    <Path d="M48 70 L48 86" stroke={accent} {...GEAR} />
    {/* Footplate — the legs are bent up against it at the catch. */}
    <Path d="M34 58 L34 80" stroke={accent} {...GEAR} />
    <Rect x={70} y={82} width={18} height={7} rx={2} stroke={accent} {...GEAR} />
    <Head cx={82} cy={44} stroke={stroke} />
    <Path d="M82 51 L78 80" stroke={stroke} {...BODY} />
    <Path d="M80 58 L50 78" stroke={stroke} {...BODY} />
    <Path d="M78 80 L58 60 L38 68" stroke={stroke} {...BODY} />
    {/* Legs drive first, pushing the seat away from the flywheel. */}
    <Path d="M92 68 L106 68 M100 62 L106 68 L100 74" stroke={accent} {...ARROW} />
  </>
);

/** No motor and no console — the curved deck is the whole identity. */
const CurvedRunner = ({ stroke, accent }: Props) => (
  <>
    <Path d="M14 102 L106 102" stroke={accent} {...GEAR} />
    <Path d="M20 74 Q 60 106 100 74" stroke={accent} {...GEAR} />
    <Path d="M20 74 L20 58 M100 74 L100 58" stroke={accent} {...GEAR} />
    <Head cx={58} cy={30} stroke={stroke} />
    <Path d="M58 37 L56 62" stroke={stroke} {...BODY} />
    <Path d="M58 44 L46 54 M58 44 L70 38" stroke={stroke} {...BODY} />
    <Path d="M56 62 L44 82 M56 62 L70 76 L74 88" stroke={stroke} {...BODY} />
    <Path d="M84 46 L102 46 M96 40 L102 46 L96 52" stroke={accent} {...ARROW} />
  </>
);

/* ------------------------------------------- single-leg and handle variants */

// One leg works, the other hangs: the per-leg load is its own number.
const SingleLegExtension = ({ stroke, accent }: Props) => (
  <>
    <Head cx={38} cy={34} stroke={stroke} />
    <Path d="M38 41 L38 66" stroke={stroke} {...BODY} />
    <Path d="M38 66 L70 66" stroke={stroke} {...BODY} />
    <Path d="M70 66 L94 50" stroke={stroke} {...BODY} />
    <Path d="M66 68 L64 94" stroke={stroke} {...BODY} />
    <Path d="M24 30 L24 74 L44 74" stroke={accent} {...GEAR} />
    <Path d="M38 74 L38 96 M56 72 L56 96" stroke={accent} {...GEAR} />
    <Rect x={88} y={44} width={14} height={7} rx={3} stroke={accent} {...GEAR} />
    <Path d="M84 88 A 34 34 0 0 1 96 62" stroke={accent} {...ARROW} />
    <Path d="M90 62 L96 62 L96 70" stroke={accent} {...ARROW} />
  </>
);

const SingleLegCurl = ({ stroke, accent }: Props) => (
  <>
    <Path d="M22 26 L22 76 L50 76" stroke={accent} {...GEAR} />
    <Path d="M22 100 L58 100" stroke={accent} {...GEAR} />
    <Head cx={32} cy={36} stroke={stroke} />
    <Path d="M32 43 L32 68" stroke={stroke} {...BODY} />
    <Path d="M32 50 L50 58" stroke={stroke} {...BODY} />
    <Path d="M32 68 L68 68" stroke={stroke} {...BODY} />
    <Path d="M68 68 L92 76" stroke={stroke} {...BODY} />
    <Path d="M64 70 L60 96" stroke={stroke} {...BODY} />
    <Path d="M50 54 L76 54 L76 62 L50 62 Z" stroke={accent} {...GEAR} />
    <Rect x={90} y={72} width={14} height={7} rx={3} stroke={accent} {...GEAR} />
    <Path d="M100 88 A 30 30 0 0 1 78 98" stroke={accent} {...ARROW} />
    <Path d="M85 97 L78 98 L82 91" stroke={accent} {...ARROW} />
  </>
);

// The lever across the hips carries the plates; the back pad replaces the bench.
const HipThrustMachine = ({ stroke, accent }: Props) => (
  <>
    <Rect x={12} y={30} width={16} height={9} rx={2} stroke={accent} {...GEAR} />
    <Path d="M12 100 L104 100" stroke={accent} {...GEAR} />
    <Head cx={20} cy={46} stroke={stroke} />
    <Path d="M22 53 L54 78" stroke={stroke} {...BODY} />
    <Path d="M54 78 L86 66" stroke={stroke} {...BODY} />
    <Path d="M86 66 L86 96" stroke={stroke} {...BODY} />
    <Path d="M86 96 L100 96" stroke={stroke} {...BODY} />
    <Path d="M46 72 L62 72 M54 72 L30 92" stroke={accent} {...GEAR} />
    <Circle cx={30} cy={92} r={7} stroke={accent} {...GEAR} />
    <Path d="M66 70 L66 46 M60 54 L66 46 L72 54" stroke={accent} {...ARROW} />
  </>
);

// The V-handle: hands a few centimetres apart, palms facing.
const CloseGripPulldown = ({ stroke, accent }: Props) => (
  <>
    <Path d="M60 18 L60 30" stroke={accent} {...GEAR} />
    <Path d="M60 30 L54 40 M60 30 L66 40" stroke={accent} {...GEAR} />
    <Head cx={60} cy={50} stroke={stroke} />
    <Path d="M60 57 L60 80" stroke={stroke} {...BODY} />
    <Path d="M60 62 L50 52 L54 40 M60 62 L70 52 L66 40" stroke={stroke} {...BODY} />
    <Path d="M60 80 L84 80 L84 98" stroke={stroke} {...BODY} />
    <Path d="M44 80 L44 96" stroke={accent} {...GEAR} />
    <Rect x={70} y={72} width={20} height={7} rx={3} stroke={accent} {...GEAR} />
    <Path d="M102 34 L102 62 M96 56 L102 62 L108 56" stroke={accent} {...ARROW} />
  </>
);

// The multi-grip bar: parallel handles at shoulder width.
const NeutralGripPulldown = ({ stroke, accent }: Props) => (
  <>
    <Path d="M60 18 L60 30" stroke={accent} {...GEAR} />
    <Path d="M38 30 L82 30 M44 30 L44 42 M76 30 L76 42" stroke={accent} {...GEAR} />
    <Head cx={60} cy={50} stroke={stroke} />
    <Path d="M60 57 L60 80" stroke={stroke} {...BODY} />
    <Path d="M60 62 L46 54 L44 40 M60 62 L74 54 L76 40" stroke={stroke} {...BODY} />
    <Path d="M60 80 L84 80 L84 98" stroke={stroke} {...BODY} />
    <Path d="M44 80 L44 96" stroke={accent} {...GEAR} />
    <Rect x={70} y={72} width={20} height={7} rx={3} stroke={accent} {...GEAR} />
    <Path d="M102 34 L102 62 M96 56 L102 62 L108 56" stroke={accent} {...ARROW} />
  </>
);

/* ------------------------------------------------------------------- map */

const DIAGRAMS: Record<string, React.ComponentType<Props>> = {
  shoulder_press_machine: ShoulderPressMachine,
  lateral_raise: LateralRaise,
  rear_delt_fly: RearDeltFly,
  shrug: Shrug,
  face_pull: FacePull,
  barbell_overhead_press: BarbellOverheadPress,
  dumbbell_shoulder_press: DumbbellShoulderPress,
  front_raise: FrontRaise,
  upright_row: UprightRow,
  assisted_pullup: AssistedPullup,
  lat_pulldown: LatPulldown,
  seated_cable_row: SeatedCableRow,
  chest_supported_row: ChestSupportedRow,
  straight_arm_pulldown: StraightArmPulldown,
  single_arm_row: SingleArmRow,
  pull_up: PullUp,
  barbell_bent_over_row: BarbellBentOverRow,
  t_bar_row: TBarRow,
  back_extension: BackExtension,
  deadlift: Deadlift,
  bicep_curl: BicepCurl,
  hammer_curl: HammerCurl,
  incline_curl: InclineCurl,
  concentration_curl: ConcentrationCurl,
  preacher_curl: PreacherCurl,
  lying_triceps_extension: LyingTricepsExtension,
  dip: Dip,
  wrist_curl_machine: WristCurlMachine,
  wrist_curl: WristCurl,
  reverse_curl: ReverseCurl,
  farmers_walk: FarmersWalk,
  hack_squat: HackSquat,
  smith_machine_squat: SmithMachineSquat,
  barbell_back_squat: BarbellBackSquat,
  bulgarian_split_squat: BulgarianSplitSquat,
  walking_lunge: WalkingLunge,
  step_up: StepUp,
  seated_crunch: SeatedCrunch,
  stability_ball_crunch: StabilityBallCrunch,
  hanging_knee_raise: HangingKneeRaise,
  seated_chest_press: SeatedChestPress,
  incline_chest_press: InclineChestPress,
  pec_deck_fly: PecDeckFly,
  cable_crossover: CableCrossover,
  smith_machine_bench_press: SmithMachineBenchPress,
  barbell_bench_press: BarbellBenchPress,
  dumbbell_bench_press: DumbbellBenchPress,
  machine_bench_press: MachineBenchPress,
  dumbbell_fly: DumbbellFly,
  push_up: PushUp,
  triceps_pushdown: TricepsPushdown,
  overhead_triceps_extension: OverheadTricepsExtension,
  leg_press: LegPress,
  leg_extension: LegExtension,
  seated_leg_curl: SeatedLegCurl,
  hip_abduction: HipAbduction,
  hip_adduction: HipAdduction,
  calf_raise: CalfRaise,
  seated_calf_raise: SeatedCalfRaise,
  goblet_squat: GobletSquat,
  romanian_deadlift: RomanianDeadlift,
  hip_thrust: HipThrust,
  cable_crunch: CableCrunch,
  plank: Plank,
  side_plank: SidePlank,
  dead_bug: DeadBug,
  pallof_press: PallofPress,
  treadmill_incline_walk: TreadmillInclineWalk,
  stationary_cycle: StationaryCycle,
  elliptical: Elliptical,
  rower: Rower,
  curved_runner: CurvedRunner,
  single_leg_extension: SingleLegExtension,
  single_leg_curl: SingleLegCurl,
  hip_thrust_machine: HipThrustMachine,
  close_grip_pulldown: CloseGripPulldown,
  neutral_grip_pulldown: NeutralGripPulldown,
};

export const DIAGRAM_PATTERN_IDS = Object.keys(DIAGRAMS);

export function hasDiagram(patternId: string): boolean {
  return patternId in DIAGRAMS;
}

export function Diagram({
  patternId,
  stroke,
  accent,
  size = 120,
}: {
  patternId: string;
  stroke: string;
  accent: string;
  size?: number;
}) {
  const Component = DIAGRAMS[patternId];
  if (!Component) return null;

  return (
    <Svg width={size} height={size} viewBox="0 0 120 120">
      <G>
        <Component stroke={stroke} accent={accent} />
      </G>
    </Svg>
  );
}
