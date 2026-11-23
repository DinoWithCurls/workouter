/**
 * Semantic colour names only; no palette lives here. Each name resolves to a CSS
 * variable that `LookProvider` sets at runtime from `src/theme/palettes.ts`.
 * Keep this list identical to `PaletteSlots`: a name with no slot behind it renders
 * transparent, silently.
 */
const slot = (name) => `rgb(var(--${name}) / <alpha-value>)`;

/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{js,jsx,ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        ground: slot('ground'),
        surface: slot('surface'),
        'surface-strong': slot('surface-strong'),
        ink: slot('ink'),
        'ink-muted': slot('ink-muted'),
        'ink-faint': slot('ink-faint'),
        rule: slot('rule'),
        action: slot('action'),
        'action-ink': slot('action-ink'),
        changed: slot('changed'),
        note: slot('note'),
        'diagram-gear': slot('diagram-gear'),
      },
      borderWidth: {
        // One outline weight for cards and controls, a lighter one for chips and pills.
        ink: '3px',
        chip: '2.5px',
      },
      borderRadius: { card: '16px', control: '13px', phone: '24px' },
    },
  },
  plugins: [],
};
