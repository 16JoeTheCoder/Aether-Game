#!/usr/bin/env node
// verify-png.mjs — structural PNG check for BRP screenshots.
//
// Usage:
//   node tools/asset-pipeline/verify-png.mjs <file.png> [...]
//
// Verifies the PNG signature, walks every chunk (length/CRC bounds), requires IHDR
// first and IEND last, and prints dimensions / bit depth / color type. Exit 1 on failure.
import fs from 'node:fs';
import path from 'node:path';

const SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const COLOR_TYPES = {
  0: 'grayscale',
  2: 'truecolor RGB',
  3: 'indexed',
  4: 'grayscale+alpha',
  6: 'truecolor RGBA',
};

function inspectPng(filePath) {
  const bytes = fs.readFileSync(filePath);
  if (bytes.length < 8 + 25 + 12) return { ok: false, error: 'file too small to be a PNG' };
  if (!bytes.subarray(0, 8).equals(SIGNATURE)) return { ok: false, error: 'bad PNG signature' };

  let offset = 8;
  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = 0;
  let chunks = 0;
  let sawIhdr = false;
  let sawIend = false;

  while (offset + 12 <= bytes.length) {
    const length = bytes.readUInt32BE(offset);
    const type = bytes.toString('latin1', offset + 4, offset + 8);
    const dataStart = offset + 8;
    const dataEnd = dataStart + length;
    const crcEnd = dataEnd + 4;
    if (crcEnd > bytes.length) return { ok: false, error: `chunk ${type} at byte ${offset} overruns file` };

    if (chunks === 0) {
      if (type !== 'IHDR' || length !== 13) return { ok: false, error: 'first chunk is not a 13-byte IHDR' };
      sawIhdr = true;
      width = bytes.readUInt32BE(dataStart);
      height = bytes.readUInt32BE(dataStart + 4);
      bitDepth = bytes[dataStart + 8];
      colorType = bytes[dataStart + 9];
    }
    chunks += 1;
    offset = crcEnd;
    if (type === 'IEND') {
      sawIend = true;
      break;
    }
  }

  if (!sawIhdr) return { ok: false, error: 'missing IHDR' };
  if (!sawIend) return { ok: false, error: 'missing IEND (truncated file)' };
  if (width === 0 || height === 0) return { ok: false, error: `invalid dimensions ${width}x${height}` };
  return {
    ok: true,
    width,
    height,
    bitDepth,
    colorType,
    colorTypeName: COLOR_TYPES[colorType] ?? `unknown(${colorType})`,
    bytes: bytes.length,
    chunks,
    trailingBytes: bytes.length - offset,
  };
}

function main() {
  const args = process.argv.slice(2);
  if (args.length === 0 || args.includes('-h') || args.includes('--help')) {
    console.log('Usage: node tools/asset-pipeline/verify-png.mjs <file.png> [...]');
    process.exit(args.length === 0 ? 2 : 0);
  }
  let failed = 0;
  for (const arg of args) {
    const file = path.resolve(process.cwd(), arg);
    let result;
    try {
      result = inspectPng(file);
    } catch (err) {
      result = { ok: false, error: err.message };
    }
    const rel = path.relative(process.cwd(), file).replace(/\\/g, '/') || file;
    if (result.ok) {
      console.log(
        `VALID  ${rel}  ${result.width}x${result.height}  ${result.bitDepth}-bit ${result.colorTypeName}  ` +
          `${(result.bytes / 1024).toFixed(1)} KB  chunks=${result.chunks}`,
      );
    } else {
      failed += 1;
      console.error(`INVALID  ${rel}  ${result.error}`);
    }
  }
  process.exit(failed === 0 ? 0 : 1);
}

main();
