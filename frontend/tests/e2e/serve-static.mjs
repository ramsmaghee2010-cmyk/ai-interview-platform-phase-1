// Dependency-free static file server for the exported site in ./out (trailingSlash layout).
import { spawnSync } from 'node:child_process';
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';

// Build the static export first (pointing at the e2e backend), then serve it.
if (process.env.BUILD_API_BASE_URL) {
  const r = spawnSync('npx next build', {
    shell: true,
    stdio: 'inherit',
    env: { ...process.env, NEXT_PUBLIC_API_BASE_URL: process.env.BUILD_API_BASE_URL },
  });
  if (r.status !== 0) process.exit(r.status ?? 1);
}

const root = join(process.cwd(), 'out');
const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.txt': 'text/plain',
};

createServer((req, res) => {
  const url = new URL(req.url ?? '/', 'http://localhost');
  let path = normalize(decodeURIComponent(url.pathname)).replace(/^(\.\.[/\\])+/, '');
  let file = join(root, path);
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  if (!existsSync(file)) file = join(root, '404.html');
  if (!existsSync(file)) {
    res.writeHead(404);
    res.end('Not found');
    return;
  }
  res.writeHead(existsSync(join(root, path)) ? 200 : 404, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream' });
  res.end(readFileSync(file));
}).listen(Number(process.env.PORT ?? 3100), () => console.log('static server ready'));
