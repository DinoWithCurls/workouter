import { registerRootComponent } from 'expo';

import App from './App';

// `expo-router/entry` used to be the entry point and did this for us. Registering
// the root component explicitly is what replaces it.
registerRootComponent(App);
