// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require("eslint/config");
const expoConfig = require("eslint-config-expo/flat");

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ["dist/*"],
  },
  {
    // jest.setup.js runs under Jest, which injects `jest` as a global.
    files: ["jest.setup.js"],
    languageOptions: { globals: { jest: "readonly" } },
  },
  {
    // `src/data/index.ts` is the only way into the reference data. `src/data/**`
    // is exempt: the seam re-exports the modules and their tests exercise them.
    files: ["src/**/*.{ts,tsx}"],
    ignores: ["src/data/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["**/data/gym-profile", "**/data/movement-library"],
              message:
                "Import reference data from '@/data', the single boundary for the gym profile and movement library.",
            },
          ],
        },
      ],
    },
  },
]);
