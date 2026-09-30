/**
 * Semantic colour names only; no palette lives here. Each name resolves to a CSS
 * variable that `ColourwayProvider` sets at runtime from `src/theme/palettes.ts`.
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
        ink: slot('ink'),
        chip: slot('chip'),
        action: slot('action'),
        'action-ink': slot('action-ink'),
        state: slot('state'),
        mark: slot('mark'),
        track: slot('track'),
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
