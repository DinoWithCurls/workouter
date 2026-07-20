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

const SingleArmDumbbellRow = ({ stroke, accent }: Props) => (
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

const InclineDumbbellCurl = ({ stroke, accent }: Props) => (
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

const MachineCrunch = ({ stroke, accent }: Props) => (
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

const ChestPressMachine = ({ stroke, accent }: Props) => (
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

const LegCurl = ({ stroke, accent }: Props) => (
  <>
    <Head cx={34} cy={38} stroke={stroke} />
    <Path d="M34 45 L34 68 L70 68" stroke={stroke} {...BODY} />
    <Path d="M70 68 L92 82" stroke={stroke} {...BODY} />
    <Path d="M20 34 L20 76 L40 76" stroke={accent} {...GEAR} />
    <Path d="M34 76 L34 98 M62 68 L62 98" stroke={accent} {...GEAR} />
    <Rect x={88} y={80} width={14} height={7} rx={3} stroke={accent} {...GEAR} />
    <Path d="M104 74 A 30 30 0 0 1 84 52" stroke={accent} {...ARROW} />
    <Path d="M78 56 L84 52 L88 58" stroke={accent} {...ARROW} />
  </>
);

const HipAdductorAbductor = ({ stroke, accent }: Props) => (
  <>
    <Head cx={60} cy={26} stroke={stroke} />
    <Path d="M60 33 L60 58" stroke={stroke} {...BODY} />
    <Path d="M60 58 L38 84 L38 100 M60 58 L82 84 L82 100" stroke={stroke} {...BODY} />
    <Path d="M26 74 L26 98 M94 74 L94 98" stroke={accent} {...GEAR} />
    <Path d="M28 84 L36 84 M92 84 L84 84" stroke={accent} {...GEAR} />
    <Path d="M14 60 L28 60 M22 54 L28 60 L22 66" stroke={accent} {...ARROW} />
    <Path d="M106 60 L92 60 M98 54 L92 60 L98 66" stroke={accent} {...ARROW} />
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

const DumbbellRomanianDeadlift = ({ stroke, accent }: Props) => (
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

const InclineWalkCycle = ({ stroke, accent }: Props) => (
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

/* ------------------------------------------------------------------- map */

const DIAGRAMS: Record<string, React.ComponentType<Props>> = {
  shoulder_press_machine: ShoulderPressMachine,
  lateral_raise: LateralRaise,
  rear_delt_fly: RearDeltFly,
  shrug: Shrug,
  assisted_pullup: AssistedPullup,
  lat_pulldown: LatPulldown,
  seated_cable_row: SeatedCableRow,
  chest_supported_row: ChestSupportedRow,
  straight_arm_pulldown: StraightArmPulldown,
  single_arm_dumbbell_row: SingleArmDumbbellRow,
  bicep_curl: BicepCurl,
  hammer_curl: HammerCurl,
  incline_dumbbell_curl: InclineDumbbellCurl,
  concentration_curl: ConcentrationCurl,
  preacher_curl: PreacherCurl,
  lying_triceps_extension: LyingTricepsExtension,
  hack_squat: HackSquat,
  smith_machine_squat: SmithMachineSquat,
  barbell_back_squat: BarbellBackSquat,
  machine_crunch: MachineCrunch,
  stability_ball_crunch: StabilityBallCrunch,
  chest_press_machine: ChestPressMachine,
  incline_chest_press: InclineChestPress,
  pec_deck_fly: PecDeckFly,
  cable_crossover: CableCrossover,
  triceps_pushdown: TricepsPushdown,
  overhead_triceps_extension: OverheadTricepsExtension,
  leg_press: LegPress,
  leg_extension: LegExtension,
  leg_curl: LegCurl,
  hip_adductor_abductor: HipAdductorAbductor,
  calf_raise: CalfRaise,
  seated_calf_raise: SeatedCalfRaise,
  goblet_squat: GobletSquat,
  dumbbell_romanian_deadlift: DumbbellRomanianDeadlift,
  hip_thrust: HipThrust,
  cable_crunch: CableCrunch,
  plank: Plank,
  side_plank: SidePlank,
  dead_bug: DeadBug,
  pallof_press: PallofPress,
  incline_walk_cycle: InclineWalkCycle,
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
