const { getDefaultConfig } = require('expo/metro-config');
const { withNativeWind } = require('nativewind/metro');

// NativeWind compiles `global.css` and injects the Tailwind output into Metro.
module.exports = withNativeWind(getDefaultConfig(__dirname), { input: './global.css' });
