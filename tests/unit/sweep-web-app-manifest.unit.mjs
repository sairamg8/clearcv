// SWEEP-02: the app opens offline (public/sw.js) but had no manifest, so no browser offered to install it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const file = (path) => readFileSync(new URL(`../../${path}`, import.meta.url));

test('the page names a manifest a browser can install the app from', () => {
  const html = String(file('index.html'));
  const href = /<link rel="manifest" href="\/([^"]+)"/.exec(html)?.[1];
  assert.ok(href, 'index.html links no manifest');
  const manifest = JSON.parse(file(`public/${href}`));
  assert.ok(manifest.name && manifest.short_name);
  assert.equal(manifest.start_url, '/');
  assert.equal(manifest.display, 'standalone');
  const sizes = manifest.icons.map((icon) => {
    const png = file(`public${icon.src}`);
    assert.equal(png.toString('latin1', 1, 4), 'PNG', icon.src);
    const size = `${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`;
    assert.equal(size, icon.sizes, icon.src); // a browser drops an icon whose size is not what it says
    return size;
  });
  assert.ok(sizes.includes('192x192') && sizes.includes('512x512'));
  assert.ok(manifest.icons.some((icon) => icon.purpose === 'maskable'));
});

test('an iPhone finds its home-screen icon', () => {
  const href = /<link rel="apple-touch-icon" href="\/([^"]+)"/.exec(String(file('index.html')))?.[1];
  assert.ok(href && file(`public/${href}`).length > 0);
});
