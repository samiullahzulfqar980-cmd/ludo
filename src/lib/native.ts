// Native bridge (Capacitor). Everything here is a no-op-safe on the web:
// plugin calls are guarded by Capacitor.isNativePlatform() and wrapped in
// try/catch, so the browser build behaves identically minus the native bits.
import { Capacitor } from '@capacitor/core';

export const isNative = Capacitor.isNativePlatform();
export const nativePlatform = Capacitor.getPlatform(); // 'web' | 'android' | 'ios'

let hapticsEnabled = true;
export const setHapticsEnabled = (v: boolean) => { hapticsEnabled = v; };

/** Call once on app start: status bar colour + splash screen + Android back button. */
export async function initNative(opts: { onBackButton?: () => boolean } = {}) {
  if (!isNative) return;
  try {
    const { StatusBar } = await import('@capacitor/status-bar');
    await StatusBar.setStyle({ style: (await import('@capacitor/status-bar')).Style.Dark }).catch(() => undefined);
    await StatusBar.setBackgroundColor({ color: '#161512' }).catch(() => undefined);
  } catch { /* web fallback */ }
  try {
    const { SplashScreen } = await import('@capacitor/splash-screen');
    await SplashScreen.hide();
  } catch { /* noop */ }
  try {
    const { App } = await import('@capacitor/app');
    App.addListener('backButton', ({ canGoBack }) => {
      const handled = opts.onBackButton?.() ?? false;
      if (!handled && !canGoBack) void App.minimizeApp().catch(() => undefined);
    });
  } catch { /* noop */ }
}

export async function haptic(kind: 'light' | 'medium' | 'success' | 'error' = 'light') {
  if (!isNative || !hapticsEnabled) return;
  try {
    const { Haptics, ImpactStyle } = await import('@capacitor/haptics');
    if (kind === 'success') await Haptics.impact({ style: ImpactStyle.Light });
    else if (kind === 'error') await Haptics.impact({ style: ImpactStyle.Medium });
    else await Haptics.impact({ style: ImpactStyle.Light });
  } catch { /* noop */ }
}

/** Share text via the OS sheet on native, navigator.share / clipboard on web. Returns how it went. */
export async function shareText(title: string, text: string): Promise<'native' | 'web' | 'clipboard' | 'failed'> {
  if (isNative) {
    try {
      const { Share } = await import('@capacitor/share');
      await Share.share({ title, text, dialogTitle: title });
      return 'native';
    } catch { /* fall through */ }
  }
  try {
    if (navigator.share) { await navigator.share({ title, text }); return 'web'; }
  } catch { /* user cancelled */ }
  try {
    await navigator.clipboard.writeText(text);
    return 'clipboard';
  } catch { return 'failed'; }
}

/** Persistent key-value storage: Capacitor Preferences on native, localStorage on web. */
export async function storageSet(key: string, value: string) {
  try { localStorage.setItem(key, value); } catch { /* private mode */ }
  if (!isNative) return;
  try {
    const { Preferences } = await import('@capacitor/preferences');
    await Preferences.set({ key, value });
  } catch { /* noop */ }
}

export async function storageGet(key: string): Promise<string | null> {
  let local: string | null = null;
  try { local = localStorage.getItem(key); } catch { /* noop */ }
  if (local !== null) return local;
  if (!isNative) return null;
  try {
    const { Preferences } = await import('@capacitor/preferences');
    const { value } = await Preferences.get({ key });
    return value ?? null;
  } catch { return null; }
}

export function openExternal(url: string) {
  window.open(url, '_blank', 'noopener,noreferrer');
}
