# relief-type

Stack a variable font's weights so text rises off the page. Each letter is drawn as a
pile of layers, heaviest at the bottom and lightest at the top, and every layer stays
centred on its letter, so nothing drifts as the weight grows.

**Demo and playground:** https://jugglingjon.github.io/relief-type/

## Use it

Not on npm yet. Until it is, import it straight from GitHub through jsDelivr:

```html
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Roboto+Flex:opsz,wdth,wght,GRAD@8..144,25..151,100..1000,-200..150&display=swap">
<style>h1{font:200px/1.1 'Roboto Flex',sans-serif;color:#ee5a3c}</style>

<h1>Relief</h1>

<script type="module">
  import { relief } from 'https://cdn.jsdelivr.net/gh/jugglingjon/relief-type@main/src/relief-type.js';
  relief('h1', { layers: 24 });
</script>
```

Once it is published:

```bash
npm install relief-type
```

```js
import { relief } from 'relief-type';
```

Without modules, `dist/relief-type.iife.min.js` puts everything on `window.ReliefType`.

The element keeps its own font, size and colour. Any font with a `wght` axis works;
[Roboto Flex](https://fonts.google.com/specimen/Roboto+Flex) has the widest range and
the `GRAD` axis. Set `summitWeight` and `baseWeight` inside the font's range: the
browser clamps anything outside it. Fonts with a single weight get their slope from
`outline` instead, for example `relief('h1', { summitWeight: 400, baseWeight: 400, outline: 0.09 })`. By default the colours are mixed from the element's `color`: darker
at the base, lighter at the summit.

## API

```js
const r = relief(elementOrSelector, options);

await r.ready;        // the font has loaded and the first rise has started
await r.play();       // rise from flat; resolves when it ends
r.seek(0.5);          // hold halfway (0 flat, 1 risen)
r.set({ rim: 0.2 });  // change any option live
r.progress;           // 0–1 through the rise
r.duration;           // seconds, staggers included
r.destroy();          // put the element back as it was
```

Calling `relief()` again on the same element returns the same controller with the new
options applied.

`autoInit()` applies relief to every `[data-relief]` element; the attribute may hold
JSON options:

```html
<h2 data-relief='{"layers": 12, "profile": "chamfer"}'>Hello</h2>
<script type="module">
  import { autoInit } from 'relief-type';
  autoInit();
</script>
```

Also exported: `defaults`, `profiles`, `easings` and `css` (the stylesheet).

## Options

| Option | Default | |
| --- | --- | --- |
| `text` | element text | Text to render |
| `layers` | `28` | Layers per letter. Fewer gives stepped contours |
| `profile` | `'dome'` | `'chamfer'`, `'dome'`, `'cove'`, or `t => spread` from 1 at the base to 0 at the summit |
| `axis` | `'wght'` | `'GRAD'` grows grade instead: no width change at all, but a shallower relief |
| `summitWeight` | `100` | Weight of the top layer |
| `baseWeight` | `880` | Weight of the bottom layer |
| `slotWeight` | `800` | Weight of the invisible copy that sets each letter's width |
| `grade` | `[-200, 150]` | Grade at summit and base when `axis` is `'GRAD'` |
| `width` | `null` | `wdth` as a percentage; `null` inherits |
| `tracking` | `0.04` | em between letter slots |
| `split` | `'glyph'` | `'word'` centres whole words instead, and letters drift |
| `colors` | from `currentColor` | Base → summit colour stops, any CSS colours, any number |
| `lightAngle` | `315` | Degrees the light comes from; 0 is the top |
| `rim` | `0.14` | Rim light and shade, 0–1 |
| `shadow` | `0.35` | Cast shadow, 0–1 |
| `leanX`, `leanY` | `-0.015`, `-0.05` | Summit offset at full height, em |
| `perspective` | `0.04` | Summit growth toward the viewer |
| `duration` | `1.6` | Seconds per layer |
| `layerStagger` | `0` | Seconds between layers: positive starts at the summit, negative at the base |
| `letterStagger` | `0.06` | Seconds between letters |
| `easing` | `'out'` | `'out'`, `'spring'`, `'inout'`, `'linear'`, a function `x => y`, or any CSS easing |
| `loop` | `false` | Rise and fall forever |
| `autoplay` | `true` | Rise on load. `false` shows it risen |
| `respectReducedMotion` | `true` | Skip the autoplay rise for viewers who ask for less motion |
| `outline` | `0` | em of outline at the base, tapering to 0 at the summit. Gives fonts with one weight (or a narrow range) a slope |
| `weightStep` | `5` | Snap animated weights to this step (see below) |
| `injectCSS` | `true` | `false` if you add the exported `css` yourself, for example under a CSP |

## How it works

- **Layers.** Each letter is drawn once per layer. The rims left showing between layers
  read as a slope, and the profile sets its shape.
- **Slots.** Heavier weights are wider. Each letter is an `inline-block` holding an
  invisible copy at `slotWeight`, and every visible layer is `position:absolute;
  left:50%; translate:-50%`, so it stays centred on that slot.
- **One animated number.** A registered `@property --rt-h` goes from 0 to 1. Weight,
  offset, scale and shadows are all `calc()` of it, so the rise is a CSS keyframe with
  a delay per layer. `play()` and `seek()` drive those animations through the Web
  Animations API.
- **Outline.** For fonts without a weight axis, each layer gets a text stroke in its own
  colour, thickest at the base. It grows evenly on both sides, so letters still don't
  drift.
- **No flicker.** Every distinct weight is a separate font instance the browser has to
  build. Animated weights snap to `weightStep` with `round()`, so a few hundred
  instances get reused instead of new ones every frame. The first rise waits for the
  font, so it never starts in a fallback.

The markup it writes uses `rt-` classes (`.rt`, `.rt-w` word, `.rt-u` letter slot,
`.rt-l` layer, `.rt-b` base layer) and `--rt-` custom properties. Screen readers get the
plain text from a visually hidden copy; the layers are `aria-hidden`.

## Browser support

Chrome and Edge 111+, Safari 16.4+, Firefox 128+. It needs `@property`, `color-mix()`
and the `translate`/`scale` properties. Older browsers without `linear()` easing get a
`cubic-bezier` stand-in, and those without `round()` skip weight snapping.

## Development

```bash
npm install
npm run build   # dist/: ES module, minified module, IIFE, types
npm test        # Playwright checks in Chromium, against src and dist
```

`index.html` is the playground. It imports `src/` directly, so it needs no build. Serve
the folder over HTTP to open it, since browsers block modules from `file://`.
Every push to `main` deploys it to GitHub Pages.

## Publishing to npm

1. `npm login`
2. `npm publish` (runs the build and the tests first)

Bump `version` in `package.json` for each later release.

## License

MIT
