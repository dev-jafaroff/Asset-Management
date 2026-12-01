// Copies ZXing's WebAssembly QR reader from zxing-wasm into public/, so the
// scan page loads it from this site, not a CDN (lib/labels/barcode-detector.ts).
// Runs on every install (postinstall), so it always matches the package.
// Plain Node: it runs before dev dependencies such as tsx may be there.

import { copyFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

const require = createRequire(import.meta.url);
const source = require.resolve("zxing-wasm/reader/zxing_reader.wasm");
const target = join(
  import.meta.dirname,
  "..",
  "public",
  "vendor",
  "zxing_reader.wasm",
);

mkdirSync(dirname(target), { recursive: true });
copyFileSync(source, target);
console.log(`Copied the QR reader to ${target}`);
