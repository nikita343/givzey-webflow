// Book a demo + /demo landing: ink in the top right corner with drops falling into it, the light-page
// cousin of the Version2 hero (client tracker, Dec 2026: "Add dripping ink (like in the Version2 page)").
// The artwork is the brand-blue CTA ink from the Webflow library, brought to life by inkLayer; the drops are
// plain DOM elements, so nothing here needs a second WebGL simulation on a light page.
import { gsap } from 'gsap';
import { REDUCED } from '../base.js';
import { inkLayer } from './ink-layer.js';

const INK = 'https://cdn.prod.website-files.com/6aa7ab6d66606ac5db06e48d/6abf8e72dcf35b4e22285b8c_cta-ink-tl.webp';
const BLUE = '#1252de';

export function initDemoInk() {
  const sec = document.querySelector('.section_demo');
  if (!sec || sec.querySelector('.gz-demo-ink')) return;
  const box = document.createElement('div'); box.className = 'gz-demo-ink'; box.setAttribute('aria-hidden', 'true');
  const img = document.createElement('img'); img.className = 'gz-demo-ink_img'; img.alt = ''; img.decoding = 'async'; img.src = INK;
  box.appendChild(img); sec.prepend(box);
  const layer = inkLayer(img, { host: sec, origin: [1, 1], seed: 4.2 });
  if (REDUCED) { layer.setReveal(1); return; }
  const o = { r: 0 };
  gsap.to(o, { r: 1, duration: 2.6, delay: .2, ease: 'power2.out', onUpdate: () => layer.setReveal(o.r) });

  // a drop falls from the top edge into the ink, then a soft ring spreads where it lands
  let alive = true, timer = 0;
  const drop = () => {
    if (!alive || document.hidden) return;
    const w = box.clientWidth, h = box.clientHeight; if (!w || !h) return;
    const x = w * (.42 + Math.random() * .46), y = h * (.16 + Math.random() * .3), s = 7 + Math.random() * 7;
    const d = document.createElement('span'); d.className = 'gz-demo-drip';
    d.style.cssText = `left:${x.toFixed(1)}px;--s:${s.toFixed(1)}px;--y:${y.toFixed(1)}px;--c:${BLUE};--d:${(.75 + y / h * .5).toFixed(2)}s`;
    const ring = document.createElement('span'); ring.className = 'gz-demo-ring';
    ring.style.cssText = `left:${x.toFixed(1)}px;top:${y.toFixed(1)}px;--c:${BLUE};animation-delay:${(.75 + y / h * .5).toFixed(2)}s`;
    box.append(d, ring);
    setTimeout(() => { d.remove(); ring.remove(); }, 3200);
  };
  const next = () => { timer = setTimeout(() => { drop(); if (Math.random() < .35) setTimeout(drop, 420); next(); }, 2600 + Math.random() * 3600); };
  layer.ready.then(() => { setTimeout(drop, 900); setTimeout(drop, 1500); next(); });
  new IntersectionObserver(es => { alive = es[0].isIntersecting; }).observe(box);
  addEventListener('pagehide', () => clearTimeout(timer));
}
