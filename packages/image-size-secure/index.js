"use strict";

const fs = require("fs");
const path = require("path");

const MAX_INPUT_SIZE = 512 * 1024;
const SUPPORTED_TYPES = ["png", "jpg", "jpeg", "bmp", "gif", "webp", "psd", "svg", "tiff", "ktx"];

function fail(message) {
  throw new TypeError(`Unsupported or malformed image: ${message}`);
}

function readInput(input) {
  if (input instanceof Uint8Array) {
    return input.subarray(0, MAX_INPUT_SIZE);
  }

  if (typeof input !== "string") {
    fail("input must be a file path or Uint8Array");
  }

  const filePath = path.resolve(input);
  const descriptor = fs.openSync(filePath, "r");
  try {
    const size = fs.fstatSync(descriptor).size;
    if (size <= 0) {
      fail("empty file");
    }

    const data = new Uint8Array(Math.min(size, MAX_INPUT_SIZE));
    fs.readSync(descriptor, data, 0, data.length, 0);
    return data;
  } finally {
    fs.closeSync(descriptor);
  }
}

function view(input, offset, bytes) {
  if (offset < 0 || bytes < 0 || offset + bytes > input.length) {
    fail("truncated header");
  }
  return new DataView(input.buffer, input.byteOffset + offset, bytes);
}

function u16le(input, offset) {
  return view(input, offset, 2).getUint16(0, true);
}

function u16be(input, offset) {
  return view(input, offset, 2).getUint16(0, false);
}

function i32le(input, offset) {
  return view(input, offset, 4).getInt32(0, true);
}

function u32le(input, offset) {
  return view(input, offset, 4).getUint32(0, true);
}

function u32be(input, offset) {
  return view(input, offset, 4).getUint32(0, false);
}

function matches(input, offset, bytes) {
  return offset + bytes.length <= input.length && bytes.every((byte, index) => input[offset + index] === byte);
}

function png(input) {
  if (!matches(input, 0, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
    return null;
  }
  if (!matches(input, 12, [0x49, 0x48, 0x44, 0x52])) {
    fail("PNG is missing IHDR");
  }
  return { width: u32be(input, 16), height: u32be(input, 20), type: "png" };
}

function gif(input) {
  if (!matches(input, 0, [0x47, 0x49, 0x46, 0x38]) || (input[4] !== 0x37 && input[4] !== 0x39) || input[5] !== 0x61) {
    return null;
  }
  return { width: u16le(input, 6), height: u16le(input, 8), type: "gif" };
}

function bmp(input) {
  if (!matches(input, 0, [0x42, 0x4d])) {
    return null;
  }
  return { width: u32le(input, 18), height: Math.abs(i32le(input, 22)), type: "bmp" };
}

function psd(input) {
  if (!matches(input, 0, [0x38, 0x42, 0x50, 0x53])) {
    return null;
  }
  return { width: u32be(input, 18), height: u32be(input, 14), type: "psd" };
}

function jpeg(input) {
  if (!matches(input, 0, [0xff, 0xd8])) {
    return null;
  }

  let offset = 2;
  while (offset < input.length) {
    while (offset < input.length && input[offset] !== 0xff) {
      offset += 1;
    }
    while (offset < input.length && input[offset] === 0xff) {
      offset += 1;
    }
    if (offset >= input.length) {
      break;
    }

    const marker = input[offset];
    offset += 1;
    if (marker === 0xd8 || marker === 0xd9 || (marker >= 0xd0 && marker <= 0xd7)) {
      continue;
    }

    const length = u16be(input, offset);
    if (length < 2 || offset + length > input.length) {
      fail("invalid JPEG segment length");
    }

    if ((marker >= 0xc0 && marker <= 0xc3) || (marker >= 0xc5 && marker <= 0xc7) || (marker >= 0xc9 && marker <= 0xcb) || (marker >= 0xcd && marker <= 0xcf)) {
      return { width: u16be(input, offset + 5), height: u16be(input, offset + 3), type: "jpg" };
    }
    offset += length;
  }
  fail("JPEG dimensions were not found");
}

function webp(input) {
  if (!matches(input, 0, [0x52, 0x49, 0x46, 0x46]) || !matches(input, 8, [0x57, 0x45, 0x42, 0x50])) {
    return null;
  }
  const kind = String.fromCharCode(...input.subarray(12, 16));
  if (kind === "VP8X") {
    const width = 1 + input[24] + (input[25] << 8) + (input[26] << 16);
    const height = 1 + input[27] + (input[28] << 8) + (input[29] << 16);
    return { width, height, type: "webp" };
  }
  if (kind === "VP8 " && matches(input, 23, [0x9d, 0x01, 0x2a])) {
    return { width: u16le(input, 26) & 0x3fff, height: u16le(input, 28) & 0x3fff, type: "webp" };
  }
  if (kind === "VP8L" && input[20] === 0x2f) {
    const bits = u32le(input, 21);
    return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1, type: "webp" };
  }
  fail("unsupported WebP variant");
}

function ktx(input) {
  if (!matches(input, 0, [0xab, 0x4b, 0x54, 0x58, 0x20, 0x31, 0x31, 0xbb, 0x0d, 0x0a, 0x1a, 0x0a])) {
    return null;
  }
  const littleEndian = u32le(input, 12) === 0x04030201;
  const get = littleEndian ? u32le : u32be;
  return { width: get(input, 36), height: get(input, 40), type: "ktx" };
}

function tiff(input) {
  const littleEndian = matches(input, 0, [0x49, 0x49, 0x2a, 0x00]);
  const bigEndian = matches(input, 0, [0x4d, 0x4d, 0x00, 0x2a]);
  if (!littleEndian && !bigEndian) {
    return null;
  }

  const read16 = littleEndian ? u16le : u16be;
  const read32 = littleEndian ? u32le : u32be;
  const directoryOffset = read32(input, 4);
  const count = read16(input, directoryOffset);
  const entriesOffset = directoryOffset + 2;
  if (count > Math.floor((input.length - entriesOffset) / 12)) {
    fail("invalid TIFF directory");
  }

  let width;
  let height;
  for (let index = 0; index < count; index += 1) {
    const entry = entriesOffset + index * 12;
    const tag = read16(input, entry);
    if (tag !== 256 && tag !== 257) {
      continue;
    }
    const fieldType = read16(input, entry + 2);
    const values = read32(input, entry + 4);
    if (values !== 1 || (fieldType !== 3 && fieldType !== 4)) {
      fail("unsupported TIFF dimension field");
    }
    const value = fieldType === 3 ? read16(input, entry + 8) : read32(input, entry + 8);
    if (tag === 256) width = value;
    if (tag === 257) height = value;
  }
  if (!width || !height) {
    fail("TIFF dimensions were not found");
  }
  return { width, height, type: "tiff" };
}

function svg(input) {
  const text = new TextDecoder().decode(input);
  const match = text.match(/<svg\b([^>]*)>/i);
  if (!match) {
    return null;
  }
  const attribute = (name) => {
    const found = match[1].match(new RegExp(`\\b${name}\\s*=\\s*[\"']?([^\\s\"'>]+)`, "i"));
    return found ? Number.parseFloat(found[1]) : undefined;
  };
  let width = attribute("width");
  let height = attribute("height");
  if (!width || !height) {
    const viewBox = attribute("viewBox");
    const viewBoxMatch = match[1].match(/\bviewBox\s*=\s*[\"']\s*[-+\d.]+\s+[-+\d.]+\s+([-+\d.]+)\s+([-+\d.]+)\s*[\"']/i);
    width ||= viewBoxMatch ? Number.parseFloat(viewBoxMatch[1]) : undefined;
    height ||= viewBoxMatch ? Number.parseFloat(viewBoxMatch[2]) : undefined;
  }
  if (!width || !height) {
    fail("SVG dimensions were not found");
  }
  return { width, height, type: "svg" };
}

function imageSize(input) {
  const data = readInput(input);
  const size = png(data) || gif(data) || bmp(data) || psd(data) || jpeg(data) || webp(data) || ktx(data) || tiff(data) || svg(data);
  if (!size || !Number.isFinite(size.width) || !Number.isFinite(size.height) || size.width <= 0 || size.height <= 0) {
    fail("image dimensions are invalid");
  }
  return size;
}

imageSize.default = imageSize;
imageSize.imageSize = imageSize;
imageSize.types = SUPPORTED_TYPES;
imageSize.disableTypes = () => {};
imageSize.disableFS = () => {};
imageSize.setConcurrency = () => {};

module.exports = imageSize;