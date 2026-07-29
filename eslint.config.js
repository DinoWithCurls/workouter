// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require("eslint-config-expo/flat");

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ["dist/*"],
  },
  {
    // The reference-data seam. `src/data/index.ts` is the only way in; reaching
    // past it to `gym-profile` or `movement-library` puts the answer to "where
    // does this data come from" back in a dozen files, which is the thing the
    // seam exists to prevent. A convention nobody enforces decays, so this is a
    // rule rather than a comment.
    //
    // `src/data/**` is exempt: the seam re-exports these, and their own tests
    // should test the implementation rather than the boundary.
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
                "Import reference data from '@/data' — the single boundary for the gym profile and movement library. See the comment atop src/data/index.ts.",
            },
          ],
        },
      ],
    },
  },
]);
