import { BarcodeDetector, prepareZXingModule } from "barcode-detector/ponyfill";

// QR codes are read with ZXing compiled to WebAssembly, the same in every
// browser (Windows browsers have no BarcodeDetector of their own). The
// .wasm file is served from public/, copied there from zxing-wasm on every
// install (scripts/copy-zxing-wasm.mjs), instead of from a CDN.
export const ZXING_WASM_PATH = "/vendor/zxing_reader.wasm";

function locateFile(path: string, prefix: string): string {
  return path.endsWith(".wasm") ? ZXING_WASM_PATH : prefix + path;
}

export function createQrDetector(): BarcodeDetector {
  prepareZXingModule({ overrides: { locateFile } });
  return new BarcodeDetector({ formats: ["qr_code"] });
}
