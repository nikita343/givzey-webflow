// Scroll reveals. Headings "bleed" in word by word (blur + ink-blue to navy), copy fades up from blur,
// tags unroll, and grids stagger. Everything is set from JS so the page still reads without it.
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';

const HEADINGS = '.heading-style-h1, .heading-style-h2, .home-press_heading, .home-story_title, .home-story_subheading, .veo-meet_heading, .veo-cap_heading, .veo-trust_heading, .veo-proof_heading, .product-faq_heading, .product-intro_heading, .product-cap_heading, .vpgo-story_title, .product-band_title, .v2-heading, .v2-mission_text, .v2-lab_title';
const COPY = '.home-product_text, .home-hero_text, .home-story_text, .home-story_label, .cta_text, .home-journey_text, .veo-meet_text, .veo-cap_intro, .veo-trust_text, .veo-proof_sub, .product-faq_sub, .product-intro_text, .vpgo-stats_note, .vpgo-story_text, .product-band_text, .product-band_lead, .product-band_cite, .v2-split_text, .v2-split_lead, .v2-lab_intro, .v2-stats_caption';
const TAGS = '.tag, .home-logos_label, .home-stats_chip, .veo-trust_tag';

// every element a reveal touches is marked, so the generic secondary-page reveals (secondary.js) leave it alone
export const claim = el => { if (el && el.dataset) el.dataset.gzMotion = '1'; return el; };

export function headingBleed(el, { delay = 0, trigger = el, start = 'top 85%', light = false } = {}) {
  claim(el);
  const split = SplitText.create(el, { type: 'words', wordsClass: 'gz-word', aria: 'auto', ignore: '.home-hero_heading-gradient' });
  const from = light ? '#9CC4FF' : '#3E7BEF';
  // keep gradient text intact (hero "97% of your donors are unmanaged.")
  const words = split.words.filter(w => !w.closest('.home-hero_heading-gradient'));
  const tl = gsap.timeline({ paused: !!trigger, delay });
  const grad = [...el.querySelectorAll('.home-hero_heading-gradient')];
  const units = [...grad, ...split.words].sort((a, b) => a.compareDocumentPosition(b) & 2 ? 1 : -1);
  tl.from(units, { opacity: 0, filter: 'blur(8px)', duration: .65, ease: 'power3.out', stagger: .03, clearProps: 'filter' }, 0);
  if (words.length) tl.from(words, { color: from, duration: .85, ease: 'power2.out', stagger: .03, clearProps: 'color' }, 0);
  if (trigger) ScrollTrigger.create({ trigger, start, once: true, onEnter: () => tl.play() });
  return tl;
}

// gradient words: the gradient sweeps in (-100% → 0%) with the reveal, then keeps drifting slowly
export function liveGradient(el, { loop = true } = {}) {
  const spans = el.querySelectorAll('.home-hero_heading-gradient');
  if (!spans.length) return gsap.timeline();
  const tl = gsap.timeline();
  tl.fromTo(spans, { backgroundPosition: '100% 0%' }, { backgroundPosition: '0% 0%', duration: 2.4, ease: 'power3.out' });
  if (loop) tl.to(spans, { backgroundPosition: '45% 0%', duration: 4.5, ease: 'sine.inOut', repeat: -1, yoyo: true });
  return tl;
}

export function fadeCopy(el, { delay = 0, trigger = el, start = 'top 88%' } = {}) {
  claim(el);
  const tl = gsap.timeline({ paused: !!trigger, delay });
  tl.from(el, { opacity: 0, filter: 'blur(6px)', y: 10, duration: .6, ease: 'power3.out' });
  if (trigger) ScrollTrigger.create({ trigger, start, once: true, onEnter: () => tl.play() });
  return tl;
}

export function unrollTag(el, { delay = 0, trigger = el, start = 'top 90%' } = {}) {
  claim(el);
  const tl = gsap.timeline({ paused: !!trigger, delay });
  tl.fromTo(el, { clipPath: 'inset(0 100% 0 0 round 100vw)', opacity: 0 }, { clipPath: 'inset(0 0% 0 0 round 100vw)', opacity: 1, duration: .6, ease: 'expo.out', clearProps: 'clipPath' });
  if (trigger) ScrollTrigger.create({ trigger, start, once: true, onEnter: () => tl.play() });
  return tl;
}

export function initReveals(skip = new Set()) {
  document.querySelectorAll(HEADINGS).forEach(el => { if (!skip.has(el) && !el.closest('.section_home-hero, .section_product-hero, .section_v2-hero, .v2-lab_card, .home-journey_scene')) headingBleed(el, { light: !!el.closest('.home-story_inner, .veo-trust_component, .vpgo-story_card, .product-band_card') }); });
  document.querySelectorAll(COPY).forEach(el => { if (!skip.has(el) && !el.closest('.section_home-hero, .section_product-hero, .section_v2-hero, .v2-lab_card, .home-journey_scene')) fadeCopy(el); });
  document.querySelectorAll(TAGS).forEach(el => { if (!skip.has(el) && !el.closest('.section_home-hero, .section_product-hero, .section_v2-hero, .v2-lab_card, .home-journey_scene')) unrollTag(el); });

  // links / buttons under copy
  gsap.utils.toArray('.home-product_link, .home-story_link, .home-testimonials_arrows, .home-product_list-item').forEach((el, i) => {
    gsap.from(el, { opacity: 0, filter: 'blur(5px)', duration: .5, ease: 'power2.out', scrollTrigger: { trigger: el, start: 'top 92%', once: true } });
  });

  // press logos: they develop like ink on paper
  const press = gsap.utils.toArray('.home-press_logo');
  if (press.length) gsap.fromTo(press, { opacity: 0, filter: 'blur(12px) grayscale(1)' }, { opacity: 1, filter: 'blur(0px) grayscale(0)', duration: .7, ease: 'power2.out', stagger: .07, clearProps: 'opacity,filter',
    onComplete: () => press.forEach(e => e.classList.add('is-in')),   // hover transitions only after the reveal, so CSS never fights GSAP
    scrollTrigger: { trigger: '.home-press_list', start: 'top 88%', once: true } });

  // footer: no reveal (Q.A.) — it simply sits there
}
