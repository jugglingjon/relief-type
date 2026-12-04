// Builds dist/: an ES module (plain and minified), a minified script for <script> tags
// that exposes window.ReliefType, and the type definitions.
import { build } from 'esbuild';
import { copyFile, mkdir, rm } from 'node:fs/promises';

const entry = 'src/relief-type.js';
const target = ['chrome111', 'firefox128', 'safari16.4'];

await rm('dist', { recursive: true, force: true });
await mkdir('dist');
await Promise.all([
  build({ entryPoints: [entry], outfile: 'dist/relief-type.js', format: 'esm', target, bundle: true }),
  build({ entryPoints: [entry], outfile: 'dist/relief-type.min.js', format: 'esm', target, bundle: true, minify: true }),
  build({ entryPoints: [entry], outfile: 'dist/relief-type.iife.min.js', format: 'iife', globalName: 'ReliefType', target, bundle: true, minify: true }),
  copyFile('src/relief-type.d.ts', 'dist/relief-type.d.ts')
]);
console.log('built dist/');
