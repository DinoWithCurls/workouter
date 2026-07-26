// Added for NativeWind v4. `jsxImportSource` routes JSX through NativeWind so
// `className` works on RN components; the preset compiles Tailwind classes.
module.exports = function (api) {
  api.cache(true);
  return {
    presets: [
      ['babel-preset-expo', { jsxImportSource: 'nativewind' }],
      'nativewind/babel',
    ],
  };
};
