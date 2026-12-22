// The one ad of the site, above the footer of the top and of the result of 今日のお題 (README「広告」).
// While the IDs are empty there is no ad, no request to Google, and no word of ads in このアプリについて.

// From AdSense, once the site is approved: "ca-pub-…" and the ID of a fixed 320×100 display unit
const CLIENT: string = "";
const SLOT: string = "";
// Only the published site asks for ads: a request from development would count as invalid traffic
const HOST = "hankakudojo.github.io";

export const ADS_ON = CLIENT !== "" && SLOT !== "";

declare global {
  interface Window {
    adsbygoogle?: object[];
  }
}

// The box stays hidden until an ad arrives (style.css), so a blocked or unfilled ad leaves no gap.
// AdSense allows no other label than this one, and nothing nearby that asks for support
export function adSlot(): string {
  if (!ADS_ON || document.documentElement.clientWidth < 320) return ""; // the ad cannot shrink: none where it would stick out
  return `<aside class="ad" aria-label="広告">
    <span class="ad-label">広告</span>
    <ins class="adsbygoogle" data-ad-client="${CLIENT}" data-ad-slot="${SLOT}"></ins>
  </aside>`;
}

let loaded = false;

// Asks for the ad of the screen just drawn. Call it from mount, when the box is in the page
export function fillAd(root: HTMLElement): void {
  if (location.hostname !== HOST || !root.querySelector(".adsbygoogle")) return;
  (window.adsbygoogle ??= []).push({});
  if (loaded) return;
  loaded = true;
  const script = document.createElement("script");
  script.async = true;
  script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${CLIENT}`;
  script.crossOrigin = "anonymous";
  document.head.append(script);
}
