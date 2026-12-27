// Build the room for the live site: one minified file instead of ~30 modules and an unminified three.js.
//   node tools/build.mjs
// Writes room/dist/room-<hash>.js and points room/index.html at it (the block between the boot markers).
// The source in room/js stays the thing you edit; the local server (serve.js) keeps loading it directly,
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
const res = await esbuild.build({
  entryPoints: [join(root, 'room/js/main.js')],
  bundle: true, format: 'esm', minify: true, target: 'es2020', write: false, legalComments: 'none',
  outfile: 'room.js', logLevel: 'warning',
  plugins: [{ name: 'three', setup(b) {
    b.onResolve({ filter: /^three$/ }, () => ({ path: join(three, 'build/three.module.js') }));
    b.onResolve({ filter: /^three\/addons\// }, (a) => ({ path: join(three, 'addons', a.path.slice('three/addons/'.length)) }));
  } }],
  banner: { js: '/* karankothari.com room. three.js (MIT, see room/vendor/three/LICENSE) + site code. Built by tools/build.mjs; edit room/js instead. */' },
});
const code = res.outputFiles[0].contents;
const hash = createHash('sha256').update(code).digest('hex').slice(0, 10);
const dist = join(root, 'room/dist'); mkdirSync(dist, { recursive: true });
for (const f of readdirSync(dist)) if (/^room-.*\.js$/.test(f)) rmSync(join(dist, f));
const name = `room-${hash}.js`;
writeFileSync(join(dist, name), code);

const html = join(root, 'room/index.html');
let page = readFileSync(html, 'utf8');
const A = '<!-- boot:start -->', B = '<!-- boot:end -->';
const i = page.indexOf(A), j = page.indexOf(B);
if (i < 0 || j < 0) { console.error('boot markers missing in room/index.html'); process.exit(1); }
page = page.slice(0, i + A.length) + `\n<script type="module" src="/room/dist/${name}"></script>\n` + page.slice(j);
page = page.replace(/<link rel="modulepreload" href="\/room\/dist\/[^"]+" \/>/, `<link rel="modulepreload" href="/room/dist/${name}" />`);
writeFileSync(html, page);
const kb = (n) => (n / 1024).toFixed(0) + ' KB';
console.log(`${name}  ${kb(code.length)} minified, ${kb(brotliCompressSync(code).length)} over the wire (brotli)`);
