// Fail-first verification for PDF contact icon legibility, centering, and symmetry:
// 1. Classic/Minimal/Executive render contact icons at 1.1x CSS-px (12.1 pt box at default 11 px,
//    ~10.0–10.6 pt drawn — slightly larger than the contact text's visual height).
// 2. Filled pack icons are centered on 24x24 with clean absolute M/L/H/V/C/Z paths (taller 18-unit
//    email envelope, no floating phone at y=0..17.8, and no mangled self-intersecting website globe)
//    in both editor SVG and exported PDF.
import { before, after, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { setup, teardown, resume, render, loadModule } from './harness.mjs';
import { snapshot } from './parity/measure.mjs';
import { iconBefore } from './parity/marks.mjs';

before(setup);
after(teardown);

const PERSONAL = {
  name: 'Alex Morgan',
  title: 'Staff Engineer',
  email: 'alex@example.com',
  phone: '+1 555 0100',
  location: 'Seattle, WA',
  website: 'alexmorgan.dev',
  linkedin: 'linkedin.com/in/alexm',
  github: 'github.com/alexm',
};

/** Bounds of a pure-absolute M/L/H/V/C/Z path string on 24x24. */
function absoluteBounds(d) {
  const tokens = d.match(/[MLHVCZ]|-?\d*\.?\d+/g) || [];
  let i = 0;
  let x = 0;
  let y = 0;
  let sx = 0;
  let sy = 0;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  const pt = (px, py) => {
    if (px < minX) minX = px;
    if (px > maxX) maxX = px;
    if (py < minY) minY = py;
    if (py > maxY) maxY = py;
  };
  while (i < tokens.length) {
    const cmd = tokens[i++];
    if (cmd === 'M') {
      x = +tokens[i++]; y = +tokens[i++]; sx = x; sy = y; pt(x, y);
    } else if (cmd === 'L') {
      x = +tokens[i++]; y = +tokens[i++]; pt(x, y);
    } else if (cmd === 'H') {
      x = +tokens[i++]; pt(x, y);
    } else if (cmd === 'V') {
      y = +tokens[i++]; pt(x, y);
    } else if (cmd === 'C') {
      const [x1, y1, x2, y2, x3, y3] = tokens.slice(i, i + 6).map(Number);
      i += 6;
      const x0 = x;
      const y0 = y;
      for (let s = 1; s <= 12; s += 1) {
        const t = s / 12;
        const u = 1 - t;
        pt(
          u * u * u * x0 + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3,
          u * u * u * y0 + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3,
        );
      }
      x = x3; y = y3;
    } else if (cmd === 'Z') {
      x = sx; y = sy;
    }
  }
  return { minX, maxX, minY, maxY, w: maxX - minX, h: maxY - minY, cx: (minX + maxX) / 2, cy: (minY + maxY) / 2 };
}

describe('FILLED contact icon geometry and PDF legibility', () => {
  it('reworked FILLED icons use pure absolute paths centered cleanly on 24x24', async () => {
    const { ICON_PACKS } = await loadModule('/src/utils/contactIconPaths.js');
    for (const field of ['email', 'phone', 'location', 'website', 'linkedin']) {
      const [[tag, attrs]] = ICON_PACKS.filled.icons[field];
      assert.equal(tag, 'path', `${field}: path shape`);
      assert.doesNotMatch(attrs.d, /[a-z]/, `${field}: pure absolute commands (no post-Z relative drift)`);
      const b = absoluteBounds(attrs.d);
      assert.ok(b.minX >= 1 && b.maxX <= 23 && b.minY >= 1 && b.maxY <= 23, `${field}: inside viewBox (${JSON.stringify(b)})`);
      assert.ok(Math.abs(b.cx - 12) <= 0.5, `${field}: horizontally centered (${b.cx.toFixed(2)})`);
      assert.ok(Math.abs(b.cy - 12) <= 0.5, `${field}: vertically centered (${b.cy.toFixed(2)})`);
      assert.ok(b.h >= 18, `${field}: fills viewBox height (${b.h.toFixed(2)})`);
    }
  });

  it('Classic PDF renders default 11px contact icons slightly larger than text (~10+ pt drawn) and aligned across the row', async () => {
    const bytes = await render(resume({
      template: 'classic',
      settings: { iconSet: 'filled', contactStyle: 'icon', iconSize: 11 },
      personal: PERSONAL,
    }));
    const snap = await snapshot(bytes);
    const emailIcon = iconBefore(snap, PERSONAL.email);
    const phoneIcon = iconBefore(snap, PERSONAL.phone);
    const locationIcon = iconBefore(snap, PERSONAL.location);
    const websiteIcon = iconBefore(snap, PERSONAL.website);
    const linkedinIcon = iconBefore(snap, PERSONAL.linkedin);

    for (const [name, icon] of [['email', emailIcon], ['phone', phoneIcon], ['location', locationIcon], ['website', websiteIcon], ['linkedin', linkedinIcon]]) {
      assert.ok(icon, `${name} icon drawn in PDF`);
      assert.ok(icon.size >= 10.0, `${name} icon drawn size ${icon.size.toFixed(2)} pt >= 10.0 pt`);
    }
    const emailHeight = emailIcon.box.y1 - emailIcon.box.y0;
    assert.ok(emailHeight >= 8.8, `email icon drawn height ${emailHeight.toFixed(2)} pt >= 8.8 pt`);
    const mid = (ic) => (ic.box.y0 + ic.box.y1) / 2;
    assert.ok(
      Math.abs(mid(phoneIcon) - mid(emailIcon)) <= 0.8,
      `phone icon aligns vertically with email (${mid(phoneIcon).toFixed(2)} vs ${mid(emailIcon).toFixed(2)})`,
    );
    assert.ok(
      Math.abs((websiteIcon.box.x1 - websiteIcon.box.x0) - (websiteIcon.box.y1 - websiteIcon.box.y0)) <= 0.25,
      'website globe prints circular and undistorted',
    );
  });
});
