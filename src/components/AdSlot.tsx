import { useEffect, useRef } from 'react';

declare global {
  interface Window {
    adsbygoogle?: unknown[];
  }
}

/**
 * Google AdSense display unit — "Sami_Chess_Display_Ad"
 * Slot: 2310191186 · client: ca-pub-1518091628900881
 *
 * The loader script lives in <head> (index.html, loaded once for the whole
 * SPA). This component renders the <ins> unit in the body and pushes it
 * exactly once per mount. The dataset guard makes it safe under React
 * StrictMode's double-effect in dev, and route changes remount it cleanly.
 */
export function AdSlot() {
  const ref = useRef<HTMLModElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || el.dataset.pushed) return;
    try {
      (window.adsbygoogle = window.adsbygoogle || []).push({});
      el.dataset.pushed = '1';
    } catch {
      // AdSense not loaded yet (offline/preview) — leave the slot empty.
    }
  }, []);

  return (
    <div className="ad-slot" aria-label="Advertisement">
      <ins
        ref={ref}
        className="adsbygoogle"
        style={{ display: 'block' }}
        data-ad-client="ca-pub-1518091628900881"
        data-ad-slot="2310191186"
        data-ad-format="auto"
        data-full-width-responsive="true"
      />
    </div>
  );
}
