/*!
 * relief-type — stack a variable font's weights so text rises off the page.
 * https://github.com/jugglingjon/relief-type · MIT
 */

/** Slope shapes: f(t) is how far a layer spreads, from 1 at the base (t = 0) to 0 at the summit (t = 1). */
export const profiles = {
  chamfer: t => 1 - t,
  dome: t => Math.sqrt(1 - t * t),
  cove: t => (1 - t) ** 2
};

/** Named easings. Each also accepts a function (x => y) or any CSS easing string. */
export const easings = {
  out: x => 1 - (1 - x) ** 3,
  spring: x => (x >= 1 ? 1 : 1 - Math.exp(-6 * x) * Math.cos(11 * x)),
  inout: x => (x < 0.5 ? 4 * x ** 3 : 1 - ((-2 * x + 2) ** 3) / 2),
  linear: x => x
};

// Used where the browser has no linear() easing.
const BEZIER = {
  out: 'cubic-bezier(.33,1,.68,1)',
  spring: 'cubic-bezier(.34,1.56,.64,1)',
  inout: 'cubic-bezier(.65,0,.35,1)',
  linear: 'linear'
};

export const defaults = Object.freeze({
  text: null, // null: use the element's text
  layers: 28,
  profile: 'dome', // 'chamfer' | 'dome' | 'cove' | (t) => number
  axis: 'wght', // 'wght' grows weight; 'GRAD' grows grade (no width change, smaller range)
  summitWeight: 100,
  baseWeight: 880,
  slotWeight: 800, // weight of the invisible copy that sets each letter's slot
  grade: [-200, 150], // GRAD at summit and base when axis is 'GRAD'
  width: null, // wdth as a percentage; null inherits
  tracking: 0.04, // em added between slots
  split: 'glyph', // 'glyph' keeps every letter in place; 'word' centres whole words (they drift)
  colors: [
    'color-mix(in oklab, currentColor 55%, black)',
    'currentColor',
    'color-mix(in oklab, currentColor 20%, white)'
  ], // base → summit, any number of stops
  lightAngle: 315, // degrees the light comes from; 0 = top, clockwise
  rim: 0.14, // rim light and shade strength, 0–1
  shadow: 0.35, // cast shadow strength, 0–1
  leanX: -0.015, // summit offset at full height, em
  leanY: -0.05,
  perspective: 0.04, // summit growth toward the viewer
  duration: 1.6, // seconds per layer
  layerStagger: 0, // seconds between layers: > 0 summit first, < 0 base first
  letterStagger: 0.06, // seconds between letters
  easing: 'out',
  loop: false, // true: rise and fall forever
  autoplay: true,
  respectReducedMotion: true, // skip the autoplay rise when the viewer asks for less motion
  outline: 0, // em of outline at the base, tapering to 0 at the summit: gives static fonts a slope
  weightStep: 5, // snap animated weights to this step so the browser reuses font instances
  injectCSS: true // false if you include `css` yourself
});

const W = 'var(--rt-top) + (var(--rt-base) - var(--rt-top)) * var(--rt-f) * var(--rt-h)';
const G = 'var(--rt-g0) + (var(--rt-g1) - var(--rt-g0)) * var(--rt-f) * var(--rt-h)';
const RIM = 'var(--rt-es) * var(--rt-rimw) * var(--rt-h)';

/** The stylesheet the library injects. */
export const css = `
@property --rt-h{syntax:'<number>';inherits:true;initial-value:1}
@keyframes rt-rise{from{--rt-h:0}to{--rt-h:1}}
.rt{position:relative;z-index:0;isolation:isolate;font-weight:var(--rt-sw);font-stretch:var(--rt-wd)}
.rt-wait{visibility:hidden}
.rt-sr{position:absolute!important;width:1px;height:1px;margin:-1px;padding:0;border:0;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.rt-w{display:inline-block;white-space:nowrap}
.rt-u{position:relative;display:inline-block;margin-inline:calc(var(--rt-track) * .5em)}
.rt-r{visibility:hidden;white-space:pre}
.rt-l{position:absolute;left:50%;top:0;white-space:pre;
  font-weight:calc(${W});
  translate:calc(-50% + (var(--rt-ox) + var(--rt-cx) * var(--rt-p)) * var(--rt-t) * var(--rt-h) * 1em) calc((var(--rt-oy) + var(--rt-cy) * var(--rt-p)) * var(--rt-t) * var(--rt-h) * 1em);
  scale:calc(1 + var(--rt-p) * var(--rt-t) * var(--rt-h));
  text-shadow:calc(var(--rt-lx) * ${RIM} * 1em) calc(var(--rt-ly) * ${RIM} * 1em) 0 rgb(255 255 255 / var(--rt-rim)),
    calc(var(--rt-lx) * ${RIM} * -1em) calc(var(--rt-ly) * ${RIM} * -1em) 0 rgb(0 0 0 / calc(var(--rt-rim) * .8));
  animation:rt-rise var(--rt-dur) var(--rt-ease) var(--rt-d) both;
  animation-iteration-count:var(--rt-it);animation-direction:var(--rt-dir)}
.rt-l.rt-b{text-shadow:calc(var(--rt-lx) * var(--rt-h) * -.05em) calc(var(--rt-ly) * var(--rt-h) * -.05em) calc(var(--rt-h) * .12em) rgb(0 0 0 / var(--rt-cast)),
  0 0 calc(var(--rt-h) * .02em) rgb(0 0 0 / calc(var(--rt-cast) * .7))}
.rt-grade .rt-l{font-weight:var(--rt-top);font-variation-settings:"GRAD" calc(${G})}
.rt-outline .rt-l{-webkit-text-stroke:calc(var(--rt-ol) * var(--rt-f) * var(--rt-h) * 1em) currentColor}
@supports (width: round(1px, 1px)){
  .rt-l{font-weight:round(${W}, var(--rt-step))}
  .rt-grade .rt-l{font-variation-settings:"GRAD" round(${G}, var(--rt-step))}
}`;

const instances = new WeakMap();
const REBUILD = ['text', 'layers', 'profile', 'split', 'layerStagger', 'letterStagger'];
const LAYOUT = ['text', 'layers', 'split', 'slotWeight', 'tracking', 'width'];

const esc = s => s.replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const graphemes = w =>
  typeof Intl !== 'undefined' && Intl.Segmenter
    ? [...new Intl.Segmenter().segment(w)].map(x => x.segment)
    : [...w];
const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
let linearOK;

function cssEase(e) {
  if (typeof e === 'string' && !easings[e]) return e;
  if (e === 'linear') return 'linear';
  if (linearOK === undefined) linearOK = typeof CSS !== 'undefined' && CSS.supports('animation-timing-function', 'linear(0, 1)');
  if (!linearOK) return BEZIER[e] || 'ease-out';
  const f = typeof e === 'function' ? e : easings[e];
  return 'linear(' + Array.from({ length: 41 }, (_, i) => (+f(i / 40)).toFixed(4)).join(',') + ')';
}

// @property only registers from the document, so the sheet always goes there,
// and into the element's shadow root too when it has one.
function injectCSS(el) {
  const root = el.getRootNode();
  for (const target of root instanceof ShadowRoot ? [document.head, root] : [document.head]) {
    if (target.querySelector('style[data-relief-type]')) continue;
    const style = document.createElement('style');
    style.setAttribute('data-relief-type', '');
    style.textContent = css;
    target.prepend(style);
  }
}

// Wait for the font, or the rise starts in the fallback and jumps when the real font swaps in.
function fontReady(el, text, weight) {
  if (typeof document === 'undefined' || !document.fonts) return Promise.resolve();
  const cs = getComputedStyle(el);
  const load = document.fonts.load(`${weight} ${cs.fontSize} ${cs.fontFamily}`, text || 'a').catch(() => {});
  return Promise.race([load, new Promise(r => setTimeout(r, 3000))]);
}

class Relief {
  constructor(el, options) {
    this.el = el;
    this.options = { ...defaults, ...options };
    if (this.options.text == null) this.options.text = el.textContent.trim().replace(/\s+/g, ' ');
    this._original = el.innerHTML;
    this._paused = null;
    if (this.options.injectCSS) injectCSS(el);

    this._sr = document.createElement('span');
    this._sr.className = 'rt-sr';
    this._fx = document.createElement('span');
    this._fx.className = 'rt rt-wait';
    this._fx.setAttribute('aria-hidden', 'true');
    el.replaceChildren(this._sr, this._fx);

    this._build();
    this._vars();
    this._ro = new ResizeObserver(() => this.measure());
    this._ro.observe(el);

    /** Resolves once the font has loaded and the first rise has started (or been skipped). */
    this.ready = fontReady(el, this.options.text, this.options.summitWeight).then(() => {
      if (!this._fx) return;
      const o = this.options;
      this._fx.classList.remove('rt-wait');
      this.measure();
      if (this._paused != null) this.seek(this._paused);
      else if (o.autoplay && !(o.respectReducedMotion && reducedMotion())) this.play();
      else this.seek(1);
    });
  }

  /** Seconds from the first layer starting to the last one finishing. */
  get duration() {
    const o = this.options;
    return o.duration + Math.abs(o.layerStagger) * (o.layers - 1) + o.letterStagger * Math.max(0, this._units - 1);
  }

  /** 0 to 1 through the rise. */
  get progress() {
    return this._anims().length ? Math.min(1, this._time() / 1000 / this.duration) : 1;
  }

  get paused() {
    return this._paused != null;
  }

  /** Play the rise from the start. Resolves when it ends (immediately when looping). */
  play() {
    this._paused = null;
    const anims = this._anims();
    for (const a of anims) {
      a.currentTime = 0;
      a.play();
    }
    if (this.options.loop || !anims.length) return Promise.resolve();
    return Promise.all(anims.map(a => a.finished.catch(() => {}))).then(() => {});
  }

  /** Hold the rise at a point from 0 (flat) to 1 (fully risen). */
  seek(progress) {
    const p = Math.min(1, Math.max(0, +progress || 0));
    this._paused = p;
    const t = p * this.duration * 1000;
    for (const a of this._anims()) {
      a.pause();
      a.currentTime = t;
    }
    return this;
  }

  /** Change options. Only rebuilds the letters when it has to. */
  set(partial = {}) {
    const prev = this.options;
    const o = (this.options = { ...prev, ...partial });
    const changed = k => k in partial && JSON.stringify(partial[k]) !== JSON.stringify(prev[k]);
    const rebuild =
      REBUILD.some(changed) || (typeof o.profile === 'function' && 'profile' in partial) ||
      (changed('colors') && o.colors.length !== prev.colors.length);
    if (rebuild) {
      const t = this._time();
      this._build();
      this._vars();
      // carry on from the same moment, so a finished rise stays finished
      for (const a of this._anims()) {
        a.currentTime = t;
        if (this._paused != null) a.pause();
      }
      if (this._paused != null) this.seek(this._paused);
    } else {
      this._vars();
      if (this._paused != null) this.seek(this._paused); // timing may have changed
    }
    if (rebuild || LAYOUT.some(changed)) this.measure();
    return this;
  }

  /** Re-measure letter positions for the perspective offset. Runs on resize by itself. */
  measure() {
    const fx = this._fx;
    if (!fx) return this;
    const fs = parseFloat(getComputedStyle(fx).fontSize) || 16;
    const F = fx.getBoundingClientRect();
    const x0 = F.left + F.width / 2;
    const y0 = F.top + F.height / 2;
    for (const u of fx.querySelectorAll('.rt-u')) {
      const r = u.getBoundingClientRect();
      u.style.setProperty('--rt-cx', ((r.left + r.width / 2 - x0) / fs).toFixed(3));
      u.style.setProperty('--rt-cy', ((r.top + r.height / 2 - y0) / fs).toFixed(3));
    }
    return this;
  }

  /** Put the element back as it was. */
  destroy() {
    this._ro.disconnect();
    this.el.innerHTML = this._original;
    instances.delete(this.el);
    this._fx = this._sr = null;
    this._list = [];
  }

  // ms since the rise started. A finished layer's own clock stops at its end, but the
  // staggered layers after it are still going, so read the shared timeline while playing.
  _time() {
    const a = this._anims()[0];
    if (!a) return 0;
    if (a.startTime != null && a.timeline && a.timeline.currentTime != null) {
      return (a.timeline.currentTime - a.startTime) * a.playbackRate;
    }
    return a.currentTime || 0;
  }

  _anims() {
    if (!this._fx) return [];
    if (!this._list) this._list = this._fx.getAnimations({ subtree: true }).filter(a => a.animationName === 'rt-rise');
    return this._list;
  }

  _build() {
    const o = this.options;
    const N = Math.max(2, Math.round(o.layers));
    const prof = typeof o.profile === 'function' ? o.profile : profiles[o.profile] || profiles.dome;
    const K = o.colors.length;
    const mix = t => {
      if (K < 2) return 'var(--rt-c0)';
      const s = t * (K - 1);
      const i = Math.min(K - 2, Math.floor(s));
      return `color-mix(in oklab, var(--rt-c${i + 1}) ${((s - i) * 100).toFixed(1)}%, var(--rt-c${i}))`;
    };
    const words = o.text.trim().split(/\s+/).filter(Boolean);
    let n = 0;
    this._fx.innerHTML = words
      .map(w => '<span class="rt-w">' + (o.split === 'word' ? [w] : graphemes(w)).map(u => {
        const e = esc(u);
        const idx = n++;
        let s = `<span class="rt-u"><span class="rt-r">${e}</span>`;
        for (let i = 0; i < N; i++) {
          const t = i / (N - 1);
          const f = prof(t);
          const es = i ? prof((i - 1) / (N - 1)) - f : 0;
          const d = Math.abs(o.layerStagger) * (o.layerStagger >= 0 ? N - 1 - i : i) + o.letterStagger * idx;
          s += `<span class="rt-l${i ? '' : ' rt-b'}" style="--rt-t:${t.toFixed(3)};--rt-f:${f.toFixed(3)};--rt-es:${es.toFixed(4)};--rt-d:${d.toFixed(3)}s;z-index:${i + 1};color:${mix(t)}">${e}</span>`;
        }
        return s + '</span>';
      }).join('') + '</span>')
      .join(' ');
    this._sr.textContent = o.text;
    this._units = n;
    this._list = null;
  }

  _vars() {
    const o = this.options;
    const a = (o.lightAngle * Math.PI) / 180;
    const grade = o.axis === 'GRAD';
    const v = {
      '--rt-top': o.summitWeight,
      '--rt-base': o.baseWeight,
      '--rt-sw': o.slotWeight,
      '--rt-wd': o.width == null ? null : o.width + '%',
      '--rt-track': o.tracking,
      '--rt-ox': o.leanX,
      '--rt-oy': o.leanY,
      '--rt-p': o.perspective,
      '--rt-rim': o.rim,
      '--rt-cast': o.shadow,
      '--rt-lx': Math.sin(a).toFixed(3),
      '--rt-ly': (-Math.cos(a)).toFixed(3),
      // how far the rims spread: from the axis, plus half the outline (the half outside the glyph)
      '--rt-rimw':
        (grade
          ? (0.03 * Math.abs(o.grade[1] - o.grade[0])) / 350
          : (0.09 * Math.abs(o.baseWeight - o.summitWeight)) / 900 + 0.004) + Math.max(0, o.outline) / 2,
      '--rt-ol': Math.max(0, o.outline),
      '--rt-g0': o.grade[0],
      '--rt-g1': o.grade[1],
      '--rt-step': o.weightStep > 0 ? o.weightStep : 0.01,
      '--rt-dur': o.duration + 's',
      '--rt-ease': cssEase(o.easing),
      '--rt-it': o.loop ? 'infinite' : 1,
      '--rt-dir': o.loop ? 'alternate' : 'normal'
    };
    o.colors.forEach((c, i) => (v['--rt-c' + i] = c));
    const st = this._fx.style;
    for (const k in v) v[k] == null ? st.removeProperty(k) : st.setProperty(k, v[k]);
    this._fx.classList.toggle('rt-grade', grade);
    this._fx.classList.toggle('rt-outline', o.outline > 0);
  }
}

/**
 * Turn an element's text into relief type.
 * @param {Element|string} el an element or a selector
 * @param {Partial<typeof defaults>} [options]
 */
export function relief(el, options = {}) {
  if (typeof el === 'string') el = document.querySelector(el);
  if (!el) throw new TypeError('relief-type: element not found');
  const existing = instances.get(el);
  if (existing) return existing.set(options);
  const r = new Relief(el, options);
  instances.set(el, r);
  return r;
}

/** Apply relief to every element with a data-relief attribute; its value may be JSON options. */
export function autoInit(root = document, selector = '[data-relief]') {
  return [...root.querySelectorAll(selector)].map(el => {
    let opts = {};
    const raw = el.getAttribute('data-relief');
    if (raw) {
      try {
        opts = JSON.parse(raw);
      } catch {
        console.warn('relief-type: data-relief is not valid JSON', el);
      }
    }
    return relief(el, opts);
  });
}

export default relief;
