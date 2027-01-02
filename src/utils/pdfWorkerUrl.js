// Vite can serve a linked dependency's dynamic ?url import as raw worker
// code during development. Resolve the worker as an asset instead.
export default new URL('pdfjs-dist/legacy/build/pdf.worker.min.mjs', import.meta.url).href;
