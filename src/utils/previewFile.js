// The editor replaces the résumé object on edits. Keep only the latest render,
// even when undo history retains older objects. A failed build can be retried.
let latest = new WeakMap();

export function renderPreviewFile(resume, build) {
  const file = build(resume);
  latest = new WeakMap([[resume, file]]);
  file.catch(() => {
    if (latest.get(resume) === file) latest.delete(resume);
  });
  return file;
}

export function previewFile(resume) {
  return latest.get(resume);
}
