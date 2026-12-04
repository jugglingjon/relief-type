// Browser checks for relief-type. Serves the repo, then drives Chromium with Playwright.
// Tests the source, and the built files too when dist/ exists.
import { createServer } from 'node:http';
import { readFile, access } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root = fileURLToPath(new URL('..', import.meta.url));
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css' };
const server = createServer(async (req, res) => {
  const path = normalize(join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname)));
  if (!path.startsWith(root)) return res.writeHead(403).end();
  try {
    const body = await readFile(path);
    res.writeHead(200, { 'content-type': types[extname(path)] || 'application/octet-stream' }).end(body);
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;

const builds = ['src'];
if (await access(join(root, 'dist/relief-type.js')).then(() => true, () => false)) builds.push('esm', 'iife');

const browser = await chromium.launch();
let failed = 0;

for (const build of builds) {
  const page = await browser.newPage({ viewport: { width: 1200, height: 900 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(`${base}/test/fixture.html?build=${build}`);
  await page.waitForFunction(() => window.loaded);

  const results = await page.evaluate(async () => {
    const out = [];
    const check = (name, ok, detail = '') => out.push({ name, ok: !!ok, detail: String(detail) });
    const RT = window.RT;
    const weights = el => [...el.querySelectorAll('.rt-l')].map(l => parseFloat(getComputedStyle(l).fontWeight));
    // the core promise: each layer stays centred on its letter's slot at every point of the rise
    const drift = el => {
      let worst = 0;
      for (const u of el.querySelectorAll('.rt-u')) {
        const ur = u.getBoundingClientRect();
        const cx = ur.left + ur.width / 2;
        for (const l of u.querySelectorAll('.rt-l')) {
          const lr = l.getBoundingClientRect();
          worst = Math.max(worst, Math.abs(lr.left + lr.width / 2 - cx));
        }
      }
      return worst;
    };

    const a = document.querySelector('#a');
    const r = RT.relief(a, { layers: 10, leanX: 0, leanY: 0, perspective: 0, autoplay: false });
    await r.ready;
    check('one slot per letter', a.querySelectorAll('.rt-u').length === 6);
    check('layers per letter', a.querySelector('.rt-u').querySelectorAll('.rt-l').length === 10);
    check('screen reader text', a.querySelector('.rt-sr').textContent === 'Relief');
    check('visual copy hidden from screen readers', a.querySelector('.rt').getAttribute('aria-hidden') === 'true');
    check('autoplay off sits risen', r.paused && r.progress === 1, r.progress);
    let w = weights(a.querySelector('.rt-u'));
    check('base layer at base weight', w[0] === 880, w[0]);
    check('top layer at summit weight', w[9] === 100, w[9]);
    check('no drift when risen', drift(a) < 0.75, drift(a).toFixed(2) + 'px');
    r.seek(0.4);
    check('no drift mid-rise', drift(a) < 0.75, drift(a).toFixed(2) + 'px');
    w = weights(a);
    check('weights snap to steps of 5', w.every(x => x % 5 === 0), w.find(x => x % 5));
    r.seek(0);
    check('flat at 0', weights(a).every(x => x === 100));
    check('same element returns same instance', RT.relief(a) === r);

    r.seek(1).set({ layers: 4 });
    check('set rebuilds layers', a.querySelector('.rt-u').querySelectorAll('.rt-l').length === 4);
    check('set keeps the held position', r.paused && r.progress === 1, r.progress);
    r.set({ colors: ['red', 'blue'] });
    const probe = document.createElement('span');
    probe.style.color = 'color-mix(in oklab, blue 0%, red)'; // red, serialised the way the layers are
    document.body.append(probe);
    const want = getComputedStyle(probe).color;
    probe.remove();
    check('colour stops change', getComputedStyle(a.querySelector('.rt-b')).color === want, getComputedStyle(a.querySelector('.rt-b')).color);
    r.set({ axis: 'GRAD' });
    check('grade axis', getComputedStyle(a.querySelector('.rt-b')).fontVariationSettings.includes('GRAD'));
    r.set({ axis: 'wght', summitWeight: 400, baseWeight: 400, outline: 0.1 }).seek(1);
    const fs = parseFloat(getComputedStyle(a).fontSize);
    const stroke = l => parseFloat(getComputedStyle(l).webkitTextStrokeWidth);
    const base = a.querySelector('.rt-b');
    check('outline thickest at the base', Math.abs(stroke(base) - 0.1 * fs) < 0.5, stroke(base));
    check('no outline at the summit', stroke(base.parentElement.lastElementChild) === 0, stroke(base.parentElement.lastElementChild));
    check('no drift with outline', drift(a) < 0.75, drift(a).toFixed(2) + 'px');
    r.set({ outline: 0, summitWeight: 100, baseWeight: 880 });
    check('outline off removes the stroke', stroke(base) === 0, stroke(base));
    r.set({ axis: 'wght', duration: 0.2, letterStagger: 0.05 });
    await r.play();
    check('play resolves risen', !r.paused && r.progress === 1, r.progress);
    r.set({ layers: 6 }); // a rebuild after the rise stays risen
    check('finished rise survives a rebuild', weights(a.querySelector('.rt-u'))[0] === 880, weights(a.querySelector('.rt-u'))[0]);

    const [b] = RT.autoInit(document, '#b');
    await b.ready;
    check('autoInit reads data-relief', b.options.layers === 6 && b.options.split === 'word');
    check('word split: one slot per word', document.querySelectorAll('#b .rt-u').length === 2);

    const c = document.querySelector('#c');
    const before = c.innerHTML;
    const rc = RT.relief(c, { autoplay: false });
    await rc.ready;
    check('reads element text', rc.options.text === 'Original markup');
    rc.destroy();
    check('destroy restores markup', c.innerHTML === before, c.innerHTML);
    check('stylesheet injected once', document.querySelectorAll('style[data-relief-type]').length === 1);
    return out;
  });

  for (const e of errors) results.push({ name: 'page error', ok: false, detail: e });
  for (const t of results) {
    if (!t.ok) failed++;
    console.log(`${t.ok ? 'ok  ' : 'FAIL'} [${build}] ${t.name}${t.ok ? '' : ' — ' + t.detail}`);
  }
  await page.close();
}

await browser.close();
server.close();
console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exit(failed ? 1 : 0);
