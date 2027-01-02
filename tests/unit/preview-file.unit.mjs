import assert from 'node:assert/strict';
import test from 'node:test';
import { previewFile, renderPreviewFile } from '../../src/utils/previewFile.js';

test('only the current résumé revision shares its in-flight and completed PDF', async () => {
  const resume = { settings: { iconSize: 11 } };
  const edited = { settings: { iconSize: 13 } };
  const file = renderPreviewFile(resume, async () => new Blob(['first']));
  assert.equal(previewFile(resume), file);
  assert.equal(previewFile(edited), undefined);
  assert.equal(await previewFile(resume), await file);
  const next = renderPreviewFile(edited, async () => new Blob(['second']));
  assert.equal(previewFile(resume), undefined);
  assert.equal(previewFile(edited), next);
});

test('a failed preview allows a fresh export and cannot discard a newer retry', async () => {
  const resume = {};
  const fail = async () => { throw new Error('font unavailable'); };
  await assert.rejects(renderPreviewFile(resume, fail), /font unavailable/);
  assert.equal(previewFile(resume), undefined);
  const stale = renderPreviewFile(resume, fail);
  const retry = renderPreviewFile(resume, async () => new Blob(['retry']));
  await assert.rejects(stale, /font unavailable/);
  assert.equal(previewFile(resume), retry);
});
