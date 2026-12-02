"use client";

import { parseReceipt, type ReceiptData } from "./domain/receipt";

/** Zmenší a odbarví fotku – OCR je rychlejší a přesnější. */
async function prepare(file: File): Promise<HTMLCanvasElement> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  const ctx = canvas.getContext("2d")!;
  ctx.filter = "grayscale(1) contrast(1.3)";
  ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  bmp.close();
  return canvas;
}

/**
 * Rozpozná účtenku přímo v prohlížeči (Tesseract.js, čeština).
 * Knihovna i model (~6 MB) se načtou až při prvním použití z vlastního serveru aplikace.
 */
export async function scanReceipt(file: File, onProgress?: (pct: number, stage: string) => void): Promise<ReceiptData & { text: string }> {
  onProgress?.(0, "Připravuji fotku…");
  const [{ createWorker }, image] = await Promise.all([import("tesseract.js"), prepare(file)]);
  const worker = await createWorker("ces", 1, {
    workerPath: "/ocr/worker.min.js",
    corePath: "/ocr/",
    langPath: "/ocr/lang",
    gzip: true,
    logger: (m: { status: string; progress: number }) => {
      if (m.status === "recognizing text") onProgress?.(Math.round(m.progress * 100), "Rozpoznávám text…");
      else onProgress?.(0, "Načítám rozpoznávání textu…");
    },
  });
  try {
    const { data } = await worker.recognize(image);
    return { ...parseReceipt(data.text), text: data.text };
  } finally {
    await worker.terminate();
  }
}
