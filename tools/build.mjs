// Build the studio (/), the world (/world/) and the room (/room/) for the live site: one minified file each, three.js included.
//   node tools/build.mjs [studio|world|room]
// Writes <name>/dist/<name>-<hash>.js and points the page at it (the block between the boot markers).
// The source in studio/js, world/js and room/js stays the thing you edit; the local server (serve.js) keeps loading it directly,
// add ?dist to a local URL to try the built file.
// esbuild is the only tool needed. It is not installed in this folder: the script uses a global one if present,
// or the copy at $ESBUILD (a path to an esbuild package folder).
import { readFileSync, writeFileSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { brotliCompressSync } from 'node:zlib';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const tryImport = async (p) => { try { return await import(p); } catch (e) { return null; } };
const esbuild = (await tryImport('esbuild'))
  || (process.env.ESBUILD && await tryImport(pathToFileURL(join(process.env.ESBUILD, 'lib/main.js')).href))
  || (await tryImport(pathToFileURL(join(root, '../medha-test-remotion/node_modules/esbuild/lib/main.js')).href));
if (!esbuild) { console.error('esbuild not found: set ESBUILD=/path/to/node_modules/esbuild'); process.exit(1); }

const three = join(root, 'room/vendor/three');
const kb = (n) => (n / 1024).toFixed(0) + ' KB', A = '<!-- boot:start -->', B = '<!-- boot:end -->';
async function bundle(name, entry, html) {
  const res = await esbuild.build({
    entryPoints: [join(root, entry)], bundle: true, format: 'esm', minify: true, target: 'es2020', write: false, legalComments: 'none', outfile: `${name}.js`, logLevel: 'warning',
    plugins: [{ name: 'three', setup(b) {
      b.onResolve({ filter: /^three$/ }, () => ({ path: join(three, 'build/three.module.js') }));
      b.onResolve({ filter: /^three\/addons\// }, (a) => ({ path: join(three, 'addons', a.path.slice('three/addons/'.length)) }));
    } }],
    banner: { js: `/* karankothari.com ${name}. three.js (MIT, see room/vendor/three/LICENSE) + site code. Built by tools/build.mjs; edit ${name}/js instead. */` },
  });
  const code = res.outputFiles[0].contents, file = `${name}-${createHash('sha256').update(code).digest('hex').slice(0, 10)}.js`, dist = join(root, name, 'dist'); mkdirSync(dist, { recursive: true });
  for (const f of readdirSync(dist)) if (f.startsWith(`${name}-`) && f.endsWith('.js')) rmSync(join(dist, f));
  writeFileSync(join(dist, file), code);
  let page = readFileSync(join(root, html), 'utf8'); const i = page.indexOf(A), j = page.indexOf(B); if (i < 0 || j < 0) { console.error(`boot markers missing in ${html}`); process.exit(1); }
  page = page.slice(0, i + A.length) + `\n<script type="module" src="/${name}/dist/${file}"></script>\n` + page.slice(j);
  page = page.replace(new RegExp(`<link rel="modulepreload" href="/${name}/dist/[^"]+"( /)?>`), `<link rel="modulepreload" href="/${name}/dist/${file}"$1>`);
  writeFileSync(join(root, html), page); console.log(`${file}  ${kb(code.length)} minified, ${kb(brotliCompressSync(code).length)} over the wire (brotli)`);
}
const only = process.argv[2];
if (!only || only === 'studio') await bundle('studio', 'studio/js/main.js', 'index.html');
if (!only || only === 'world') await bundle('world', 'world/js/main.js', 'world/index.html');
if (!only || only === 'room') await bundle('room', 'room/js/main.js', 'room/index.html');
