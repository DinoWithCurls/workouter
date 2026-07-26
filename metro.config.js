// Added for NativeWind v4 — compiles `global.css` and injects the Tailwind output
// into the Metro pipeline. Otherwise the default Expo config, untouched.
const { getDefaultConfig } = require('expo/metro-config');
const { withNativeWind } = require('nativewind/metro');

module.exports = withNativeWind(getDefaultConfig(__dirname), { input: './global.css' });
