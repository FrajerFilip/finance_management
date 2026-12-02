// Zkopíruje soubory Tesseract.js (OCR účtenek) do public/ocr, aby se hostovaly
// spolu s aplikací – bez CDN, fotky ani modely nejdou přes cizí servery.
import { cpSync, existsSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(import.meta.url);
const out = path.resolve("public/ocr");
mkdirSync(path.join(out, "lang"), { recursive: true });

const pkgDir = (name) => path.dirname(require.resolve(`${name}/package.json`));
const files = [
  [path.join(pkgDir("tesseract.js"), "dist/worker.min.js"), "worker.min.js"],
  [path.join(pkgDir("tesseract.js-core"), "tesseract-core-simd-lstm.wasm.js"), "tesseract-core-simd-lstm.wasm.js"],
  [path.join(pkgDir("tesseract.js-core"), "tesseract-core-lstm.wasm.js"), "tesseract-core-lstm.wasm.js"],
  [path.join(pkgDir("@tesseract.js-data/ces"), "4.0.0_best_int/ces.traineddata.gz"), "lang/ces.traineddata.gz"],
];
for (const [from, to] of files) {
  if (!existsSync(from)) throw new Error(`Chybí ${from} – spusť npm install`);
  cpSync(from, path.join(out, to));
}
console.log("OCR soubory připraveny v public/ocr");
