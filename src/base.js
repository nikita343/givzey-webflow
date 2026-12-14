// Files deployed next to givzey.js (Vercel)
export const BASE = new URL('./', import.meta.url);   // base.js is bundled into givzey.js
export const ASSET = p => new URL(p, BASE).href;
export const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const isTouch = matchMedia('(hover: none)').matches;

// The srcset file that stays sharp when the image is drawn `cssWidth` CSS px wide on this screen.
// Webflow writes sizes="100vw" for the inks, but on phones they are drawn 2–4x wider than the viewport,
// so img.currentSrc is the 800w file; textures (canvas/WebGL) pick their own file instead.
export function bestSrc(img, cssWidth = img.offsetWidth, cap = 2) {
  const want = (cssWidth || 0) * Math.min(devicePixelRatio || 1, cap);
  const set = (img.getAttribute('srcset') || '').split(',').map(s => s.trim().split(/\s+/))
    .filter(([u, d]) => u && /^\d+w$/.test(d || '')).map(([u, d]) => ({ u, w: parseInt(d, 10) })).sort((a, b) => a.w - b.w);
  if (!set.length || !want) return img.currentSrc || img.src;
  return (set.find(c => c.w >= want) || set[set.length - 1]).u;
}
