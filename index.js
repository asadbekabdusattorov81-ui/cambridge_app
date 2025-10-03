import 'react-native-gesture-handler';
import 'expo-dev-client';

import { registerRootComponent } from 'expo';
import TrackPlayer from 'react-native-track-player';
import App from './App';

// (faqat devda kerak bo'ladigan shim; prodga ta'sir qilmaydi)
if (process.env.NODE_ENV !== 'production' && !globalThis.require && globalThis.__r) {
  globalThis.require = globalThis.__r;
}

// Ilovani ro'yxatdan o'tkazish
registerRootComponent(App);

// 🔊 Background media notification servisini ro'yxatdan o'tkazish
// Eslatma: default exportni aniq olish uchun .default bilan
TrackPlayer.registerPlaybackService(() => require('./trackPlayerService').default);
