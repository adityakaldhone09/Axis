import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
const base = process.argv[2] ?? 'http://localhost:3002';
const page = await fetch(`${base}/login`);
assert.equal(page.status, 200);
const html = await page.text();
for (const marker of ['/favicon.ico', '/icon.png', '/apple-icon.png', '/manifest.webmanifest']) assert.ok(html.includes(marker), `Missing metadata: ${marker}`);
for (const [url, file] of [
  ['/favicon.ico', 'src/app/favicon.ico'], ['/icon.png', 'src/app/icon.png'],
  ['/apple-icon.png', 'src/app/apple-icon.png'], ['/axis-icon-192.png', 'public/axis-icon-192.png'],
  ['/axis-icon-512.png', 'public/axis-icon-512.png'],
]) {
  const response = await fetch(base + url, { cache: 'no-store' });
  assert.equal(response.status, 200);
  assert.ok(response.headers.get('content-type')?.startsWith('image/'));
  assert.deepEqual(Buffer.from(await response.arrayBuffer()), await readFile(file));
  console.log(JSON.stringify({ url, status: response.status, exactAssetMatch: true }));
}
const manifest = await (await fetch(`${base}/manifest.webmanifest`)).json();
assert.equal(manifest.name, 'Axis');
assert.equal(manifest.icons.length, 2);
console.log('Built metadata and served icon responses verified.');
