import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  // Bundle id — change to your own before publishing to the stores.
  appId: 'com.ludo.chess',
  appName: 'Lichess',
  webDir: 'dist',
  backgroundColor: '#161512',
  server: {
    // https scheme gives the WebView a secure origin (WebAssembly, storage).
    androidScheme: 'https',
    // Live-reload hint for local emulator/device debugging only:
    // uncomment, set your machine's LAN IP, then run `npm run dev` + `npx cap sync`.
    // url: 'http://192.168.1.50:5173',
    // cleartext: true,
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 600,
      launchAutoHide: false, // hidden from JS once the app is ready (src/lib/native.ts)
      backgroundColor: '#161512',
      androidScaleType: 'CENTER_CROP',
      showSpinner: false,
    },
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#161512',
    },
  },
};

export default config;
