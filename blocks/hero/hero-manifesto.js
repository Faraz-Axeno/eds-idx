// Hero Statement "Blurred Manifesto" (classes_manifesto), loaded by hero.js only when the option
// is on: the background photo blurs behind the statement, and its lines (the Text's heading and
// paragraphs, split at their line breaks) light up one after another, each swept from left to
// right, every time the section comes on screen, as the About Us manifesto and the Community
// prototype. A scroll down before the last line is lit lights the rest quickly, from where each
// one is, and the page stays; the next scroll moves it on (as the About Us manifesto). Under
// reduced motion and in Universal Editor (hero-manifesto.css) the lines show lit at once.

import { attachToSnap } from '../../scripts/utils/gesture-stepper.js';

// between one line and the next, before the first one, and each line's sweep (hero-manifesto.css)
const LINE_MS = 750;
const FIRST_MS = 300;
const SWEEP_MS = 800;
// hurried: each line still to light sweeps in this long, this far after the one before
const HURRY_MS = 450;
const HURRY_GAP_MS = 120;
// and once the last one is lit, the scroll that hurried them can't yet move the page on
const HURRY_SETTLE_MS = 300;

/**
 * Arriving from the section above (and going back to it), the page still scrolls but both
 * screens are held in place (manifesto-handover, hero-manifesto.css): the statement fades in
 * over the section above, its text rising, as the photo behind seems to blur (the Community
 * prototype); leaving downwards it scrolls away as usual. Not in Universal Editor or under
 * reduced motion.
 * @param {Element} section the statement's section
 */
function holdHandover(section) {
  const above = section.previousElementSibling;
  // one wrapper each (a section of one block), each held as a whole
  if (!above?.classList.contains('section') || above.children.length !== 1
    || section.children.length !== 1 || document.querySelector('[data-aue-resource]')
    || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  let frame = 0;
  let holding = false;
  const update = () => {
    frame = 0;
    const { top } = section.getBoundingClientRect();
    const height = section.offsetHeight;
    const on = top > 0.5 && top < height - 0.5;
    if (on) section.style.setProperty('--handover', (1 - top / height).toFixed(4));
    if (on === holding) return;
    holding = on;
    // the wrappers are fixed to the screen while held, so the sections keep their height
    [section, above].forEach((el) => {
      el.style.height = on ? `${el.offsetHeight}px` : '';
      el.classList.toggle('manifesto-handover', on);
    });
    if (!on) section.style.removeProperty('--handover');
  };
  window.addEventListener('scroll', () => { if (!frame) frame = requestAnimationFrame(update); }, { passive: true });
  update();
}

/**
 * @param {Element} block the Statement hero
 * @param {Element|null} textCell its Text
 */
export default function decorateManifesto(block, textCell) {
  if (!textCell) return;
  let i = 0;
  textCell.querySelectorAll(':scope > :is(h1, h2, h3, h4, h5, h6, p)').forEach((group) => {
    group.classList.add('manifesto-group');
    // a line per line break; plain text without any (a heading in Universal Editor can't hold
    // one) splits at its sentences' ends instead, a space or none before the next capital
    if (!group.querySelector('br') && !group.children.length) {
      const sentences = group.textContent.trim().split(/(?<=[.!?])\s*(?=[A-Z])/);
      if (sentences.length > 1) {
        group.replaceChildren(...sentences.flatMap((text, k) => (k
          ? [document.createElement('br'), document.createTextNode(text)]
          : [document.createTextNode(text)])));
      }
    }
    const parts = [[]];
    [...group.childNodes].forEach((node) => {
      if (node.nodeName === 'BR') parts.push([]);
      else parts[parts.length - 1].push(node);
    });
    const lines = parts.filter((nodes) => nodes.some((node) => node.textContent.trim()))
      .map((nodes) => {
        const line = document.createElement('span');
        line.className = 'manifesto-line';
        line.style.setProperty('--i', i);
        i += 1;
        line.append(...nodes, ' ');
        return line;
      });
    group.replaceChildren(...lines);
  });
  block.style.setProperty('--line-ms', `${LINE_MS}ms`);

  const lines = [...block.querySelectorAll('.manifesto-line')];
  const litMs = FIRST_MS + Math.max(0, lines.length - 1) * LINE_MS + SWEEP_MS;
  let revealedAt = 0;
  let hurried = false;
  let settleUntil = 0;
  // the lines are still lighting up on their own
  const lighting = () => block.classList.contains('is-revealed') && !hurried
    && !block.classList.contains('is-lit') && performance.now() < revealedAt + litMs;
  // the rest lit quickly: each line not yet lit sweeps on from where it is, one after another
  const hurry = () => {
    hurried = true;
    const unlit = (line) => parseFloat(getComputedStyle(line).backgroundPositionX) > 0.5;
    const pending = lines.filter(unlit);
    pending.forEach((line, k) => {
      const from = getComputedStyle(line).backgroundPosition;
      line.style.transition = 'none';
      line.style.backgroundPosition = '0 0';
      line.animate({ backgroundPosition: [from, '0 0'] }, {
        duration: HURRY_MS, delay: k * HURRY_GAP_MS, easing: 'ease-out', fill: 'backwards',
      });
    });
    settleUntil = performance.now() + HURRY_MS
      + Math.max(0, pending.length - 1) * HURRY_GAP_MS + HURRY_SETTLE_MS;
  };
  // left: back to the stylesheet's own reveal, ready to play again
  const reset = () => {
    hurried = false;
    lines.forEach((line) => {
      line.getAnimations().forEach((animation) => animation.cancel());
      line.style.removeProperty('transition');
      line.style.removeProperty('background-position');
    });
  };

  // lit once the section has arrived. Left upwards (on down the page) it stays lit, so coming
  // back up to it shows it white at once (.is-lit, hero-manifesto.css), as the About Us
  // manifesto; left downwards (back up to the section above) it goes dim again, to play again
  // when it next arrives. A section snapped just off screen still touches its edge, so is never
  // "out". The section is watched, not the block, which is held on screen while it arrives.
  const section = block.closest('.section') || block;
  const observer = new IntersectionObserver(([entry]) => {
    if (entry.intersectionRatio >= 0.95 && !block.classList.contains('is-revealed')) {
      revealedAt = performance.now();
      block.classList.add('is-revealed');
    } else if (entry.intersectionRatio < 0.05 && block.classList.contains('is-revealed')) {
      if (entry.boundingClientRect.top < 0) {
        block.classList.add('is-lit');
      } else {
        block.classList.remove('is-revealed', 'is-lit');
        reset();
      }
    }
  }, { threshold: [0.05, 0.95] });
  observer.observe(section);
  if (section === block) return;
  holdHandover(section);

  // the snap engine asks before it pages: while the lines are still lighting, a scroll down
  // lights the rest instead, and the page stays put until they are; up moves the page as ever
  attachToSnap(section, {
    canScrollDown: lighting,
    canScrollUp: () => false,
    scrollDown: hurry,
    scrollUp: () => {},
    isBusy: () => performance.now() < settleUntil,
    hurryDown: () => {},
  }, () => {});
}
