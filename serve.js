const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const PORT = Number(process.argv[2] || process.env.PORT) || 4319;

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.json': 'application/json',
  '.glb': 'model/gltf-binary',
  '.woff2': 'font/woff2',
  '.wasm': 'application/wasm',
  '.mjs': 'text/javascript; charset=utf-8',
};

const server = http.createServer((req, res) => {
  // dev only: the page posts review stills here (tools/shot.sh)
  if (req.method === 'POST' && req.url.startsWith('/__shot')) {
    const name = (new URL(req.url, 'http://x').searchParams.get('name') || 'shot.jpg').replace(/[^a-zA-Z0-9._-]/g, '_');
    const dir = process.env.SHOTS || path.join(ROOT, '_shots');
    fs.mkdirSync(dir, { recursive: true });
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => { fs.writeFileSync(path.join(dir, name), Buffer.concat(chunks)); res.writeHead(200); res.end('ok'); });
    return;
  }
  let urlPath = decodeURIComponent(req.url.split('?')[0]);
  if (urlPath.endsWith('/')) urlPath += 'index.html';
  else if (!path.extname(urlPath) && fs.existsSync(path.join(ROOT, path.normalize(urlPath), 'index.html'))) { res.writeHead(301, { Location: urlPath + '/' }); return res.end(); }

  const filePath = path.join(ROOT, path.normalize(urlPath));
  if (!filePath.startsWith(ROOT)) {
    res.writeHead(403);
    return res.end('Forbidden');
  }

  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      return res.end('Not found');
    }
    const ext = path.extname(filePath).toLowerCase();
    // dev: /, /world/ and /room/ load the source modules (add ?dist to try the built files, as the live site does)
    const app = filePath === path.join(ROOT, 'room/index.html') ? 'room' : filePath === path.join(ROOT, 'world/index.html') ? 'world' : filePath === path.join(ROOT, 'index.html') ? 'studio' : null;
    if (app && !/[?&]dist\b/.test(req.url)) {
      data = Buffer.from(String(data)
        .replace(new RegExp(`<link rel="modulepreload" href="/${app}/dist/[^"]+"( /)?>\\n?`), '')
        .replace(/<!-- boot:start -->[\s\S]*<!-- boot:end -->/, `<script type="importmap">{ "imports": { "three": "/room/vendor/three/build/three.module.js", "three/addons/": "/room/vendor/three/addons/" } }</script>\n<script type="module" src="/${app}/js/main.js"></script>`));
    }
    res.writeHead(200, { 'Content-Type': TYPES[ext] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(data);
  });
});

server.listen(PORT, () => {
  console.log(`Karan Kothari serving at http://localhost:${PORT}`);
});
