import {
  decryptBytes,
  encryptBytes,
  ENCRYPTION_OVERHEAD_BYTES,
} from './crypto';
import type { KdfStrength } from './settings';

/**
 * StegoVault binary frame layout embedded into RGB LSBs of opaque pixels (alpha === 255):
 *   [0..3]  Magic bytes: "SVLT" (0x53, 0x56, 0x4C, 0x54)
 *   [4]     Format version:
 *             0x01 -> Legacy PBKDF2 iterations (100k standard / 250k high)
 *             0x02 -> Current PBKDF2 iterations (600k standard / 900k high)
 *   [5]     Flags:
 *             0x01 -> AES-256-GCM encrypted
 *             0x02 -> File payload (otherwise UTF-8 text)
 *             0x04 -> High PBKDF2 iteration tier
 *   [6..9]  Payload length (uint32 big-endian)
 *   [10..]  Payload bytes
 */
const MAGIC = [0x53, 0x56, 0x4c, 0x54] as const;
const FORMAT_VERSION_V1 = 0x01;
const FORMAT_VERSION_V2 = 0x02;
const FLAG_ENCRYPTED = 0x01;
const FLAG_FILE = 0x02;
const FLAG_HIGH_KDF = 0x04;
const KNOWN_FLAGS_MASK = FLAG_ENCRYPTED | FLAG_FILE | FLAG_HIGH_KDF;

export const HEADER_BYTES = 10;

// Explicit upload, dimension, and payload safety limits.
export const MAX_IMAGE_FILE_BYTES = 20 * 1024 * 1024; // 20 MB
export const MAX_IMAGE_DIMENSION = 8_192; // 8,192 px per side
export const MAX_IMAGE_PIXELS = 25_000_000; // 25 megapixels max RGBA canvas
export const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024; // 10 MB document upload cap
export const MAX_PAYLOAD_BYTES = 12 * 1024 * 1024; // 12 MB hard allocation cap during decode

export const ALLOWED_IMAGE_MIME_TYPES = [
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/bmp',
] as const;

const WINDOWS_RESERVED_NAMES = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\..*)?$/i;

export interface ImageInfo {
  width: number;
  height: number;
  totalPixels: number;
  opaquePixels: number;
  maxBytes: number;
  maxPlainTextBytes: number;
  maxEncryptedTextBytes: number;
  fileName: string;
  fileSize: number;
  mimeType: string;
  dataUrl: string;
}

export interface DecodedTextResult {
  kind: 'text';
  text: string;
  encrypted: boolean;
  kdfStrength: KdfStrength;
  payloadBytes: number;
}

export interface DecodedFileResult {
  kind: 'file';
  fileName: string;
  mimeType: string;
  data: Uint8Array;
  encrypted: boolean;
  kdfStrength: KdfStrength;
  payloadBytes: number;
}

export type DecodedPayload = DecodedTextResult | DecodedFileResult;

export interface EncodedOutput {
  blob: Blob;
  url: string;
  width: number;
  height: number;
  bytesWritten: number;
  capacityBytes: number;
  encrypted: boolean;
}

export interface StegoHeaderInspection {
  found: boolean;
  version?: number;
  encrypted?: boolean;
  isFile?: boolean;
  kdfStrength?: KdfStrength;
  payloadLength?: number;
}

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder('utf-8', { fatal: false });

function yieldFrame(): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, 0);
  });
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function getTextByteLength(text: string): number {
  return textEncoder.encode(text).length;
}

function countOpaquePixels(data: Uint8ClampedArray): number {
  let opaquePixels = 0;
  for (let i = 3; i < data.length; i += 4) {
    if (data[i] === 255) {
      opaquePixels += 1;
    }
  }
  return opaquePixels;
}

function getCapacityBytesFromOpaqueCount(opaquePixels: number): {
  totalRawBytes: number;
  maxPayloadBytes: number;
} {
  const totalRawBytes = Math.floor((opaquePixels * 3) / 8);
  const maxPayloadBytes = Math.max(0, totalRawBytes - HEADER_BYTES);
  return { totalRawBytes, maxPayloadBytes };
}

/**
 * Strips path traversal, control characters, bidirectional text overrides,
 * OS-reserved symbols, and reserved Windows device names from embedded filenames.
 */
export function sanitizeRecoveredFileName(rawName: string): string {
  const fallback = 'recovered-file';
  if (typeof rawName !== 'string' || rawName.length === 0) return fallback;

  // Remove control chars and Unicode bidirectional override characters.
  const withoutControls = rawName
    .replace(/[\u0000-\u001f\u007f-\u009f]/g, '')
    .replace(/[\u202a-\u202e\u2066-\u2069]/g, '');

  // Keep only the final path segment (blocks ../, ..\, and absolute paths).
  const baseName = withoutControls.split(/[\\/]+/).pop() ?? '';

  // Remove filesystem-reserved characters and trim surrounding dots/whitespace.
  let cleaned = baseName
    .replace(/[<>:"|?*]/g, '_')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^\.+/, '')
    .replace(/[. ]+$/, '');

  if (!cleaned) return fallback;

  if (WINDOWS_RESERVED_NAMES.test(cleaned)) {
    cleaned = `file_${cleaned}`;
  }

  // Enforce a safe length limit while preserving the file extension if possible.
  const MAX_LEN = 120;
  if (cleaned.length > MAX_LEN) {
    const lastDot = cleaned.lastIndexOf('.');
    if (lastDot > 0 && cleaned.length - lastDot <= 16) {
      const ext = cleaned.slice(lastDot);
      cleaned = cleaned.slice(0, MAX_LEN - ext.length) + ext;
    } else {
      cleaned = cleaned.slice(0, MAX_LEN);
    }
  }

  return cleaned || fallback;
}

/**
 * Normalizes an embedded MIME string for safe display (drops control characters and parameters).
 * Always use `application/octet-stream` when constructing downloadable Blob URLs.
 */
export function sanitizeRecoveredMimeType(rawMime: string): string {
  if (typeof rawMime !== 'string') return 'application/octet-stream';
  const cleaned = rawMime
    .split(';')[0]
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .trim()
    .toLowerCase();
  if (/^[a-z0-9!#$&^_.+-]+\/[a-z0-9!#$&^_.+-]+$/.test(cleaned)) {
    return cleaned.slice(0, 128);
  }
  return 'application/octet-stream';
}

export function validateImageFile(file: File): void {
  if (file.size === 0) {
    throw new Error('The selected image file is empty.');
  }
  if (file.size > MAX_IMAGE_FILE_BYTES) {
    throw new Error(
      `Image file is too large (${formatBytes(file.size)}). Maximum allowed size is ${formatBytes(MAX_IMAGE_FILE_BYTES)}.`,
    );
  }
  const normalizedType = file.type.toLowerCase();
  if (!ALLOWED_IMAGE_MIME_TYPES.includes(normalizedType as (typeof ALLOWED_IMAGE_MIME_TYPES)[number])) {
    throw new Error('Unsupported image format. Please choose a PNG, JPG, WebP, or BMP image.');
  }
}

export function validateDocumentFile(file: File): void {
  if (file.size === 0) {
    throw new Error('The selected document is empty.');
  }
  if (file.size > MAX_DOCUMENT_BYTES) {
    throw new Error(
      `Document is too large (${formatBytes(file.size)}). Maximum supported document size is ${formatBytes(MAX_DOCUMENT_BYTES)}.`,
    );
  }
}

function validateImageDimensions(width: number, height: number): void {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    throw new Error('The image has invalid dimensions.');
  }
  if (width > MAX_IMAGE_DIMENSION || height > MAX_IMAGE_DIMENSION) {
    throw new Error(
      `Image dimensions (${width} × ${height}) exceed the maximum of ${MAX_IMAGE_DIMENSION.toLocaleString()} px per side.`,
    );
  }
  if (width * height > MAX_IMAGE_PIXELS) {
    throw new Error(
      `Image resolution (${(width * height / 1_000_000).toFixed(1)} MP) exceeds the ${MAX_IMAGE_PIXELS / 1_000_000} MP safety limit.`,
    );
  }
}

export function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      try {
        validateImageDimensions(img.naturalWidth || img.width, img.naturalHeight || img.height);
        resolve(img);
      } catch (err) {
        reject(err);
      }
    };
    img.onerror = () =>
      reject(new Error('Could not decode this image file. Please try a different PNG, JPG, or WebP.'));
    img.src = src;
  });
}

export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Failed to read the selected file.'));
    reader.readAsDataURL(file);
  });
}

export async function loadValidatedImageFile(file: File): Promise<{
  image: HTMLImageElement;
  dataUrl: string;
  width: number;
  height: number;
}> {
  validateImageFile(file);
  const dataUrl = await readFileAsDataUrl(file);
  const image = await loadImageElement(dataUrl);
  const width = image.naturalWidth || image.width;
  const height = image.naturalHeight || image.height;
  return { image, dataUrl, width, height };
}

export async function analyzeCoverImage(file: File): Promise<{ info: ImageInfo; image: HTMLImageElement }> {
  const { image, dataUrl, width, height } = await loadValidatedImageFile(file);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    throw new Error('Unable to access the HTML5 Canvas 2D context.');
  }

  ctx.drawImage(image, 0, 0);
  const imageData = ctx.getImageData(0, 0, width, height);
  const opaquePixels = countOpaquePixels(imageData.data);
  const { maxPayloadBytes } = getCapacityBytesFromOpaqueCount(opaquePixels);
  const maxBytes = Math.min(maxPayloadBytes, MAX_PAYLOAD_BYTES);
  const maxPlainTextBytes = maxBytes;
  const maxEncryptedTextBytes = Math.max(0, maxBytes - ENCRYPTION_OVERHEAD_BYTES);

  return {
    image,
    info: {
      width,
      height,
      totalPixels: width * height,
      opaquePixels,
      maxBytes,
      maxPlainTextBytes,
      maxEncryptedTextBytes,
      fileName: file.name,
      fileSize: file.size,
      mimeType: file.type,
      dataUrl,
    },
  };
}

function buildFrame(payload: Uint8Array, flags: number): Uint8Array {
  if (payload.length > MAX_PAYLOAD_BYTES) {
    throw new Error(
      `Payload (${formatBytes(payload.length)}) exceeds the ${formatBytes(MAX_PAYLOAD_BYTES)} safety limit.`,
    );
  }
  const frame = new Uint8Array(HEADER_BYTES + payload.length);
  frame[0] = MAGIC[0];
  frame[1] = MAGIC[1];
  frame[2] = MAGIC[2];
  frame[3] = MAGIC[3];
  frame[4] = FORMAT_VERSION_V2;
  frame[5] = flags & KNOWN_FLAGS_MASK;

  const view = new DataView(frame.buffer);
  view.setUint32(6, payload.length, false);
  frame.set(payload, HEADER_BYTES);
  return frame;
}

function parseHeader(header: Uint8Array, maxAvailablePayloadBytes: number): StegoHeaderInspection {
  if (header.length < HEADER_BYTES) return { found: false };
  for (let i = 0; i < 4; i += 1) {
    if (header[i] !== MAGIC[i]) return { found: false };
  }

  const version = header[4];
  if (version !== FORMAT_VERSION_V1 && version !== FORMAT_VERSION_V2) {
    return { found: false };
  }

  const flags = header[5];
  // Reject headers with unrecognized reserved flag bits.
  if ((flags & ~KNOWN_FLAGS_MASK) !== 0) {
    return { found: false };
  }

  const view = new DataView(header.buffer, header.byteOffset, header.byteLength);
  const payloadLength = view.getUint32(6, false);

  // Validate length bounds strictly against both hard cap and actual image capacity.
  if (
    payloadLength === 0 ||
    payloadLength > MAX_PAYLOAD_BYTES ||
    payloadLength > maxAvailablePayloadBytes
  ) {
    return { found: false };
  }

  return {
    found: true,
    version,
    encrypted: (flags & FLAG_ENCRYPTED) !== 0,
    isFile: (flags & FLAG_FILE) !== 0,
    kdfStrength: (flags & FLAG_HIGH_KDF) !== 0 ? 'high' : 'standard',
    payloadLength,
  };
}

function serializeFileBundle(fileName: string, mimeType: string, bytes: Uint8Array): Uint8Array {
  const safeName = sanitizeRecoveredFileName(fileName);
  const safeMime = sanitizeRecoveredMimeType(mimeType);
  const nameBytes = textEncoder.encode(safeName.slice(0, 255));
  const mimeBytes = textEncoder.encode(safeMime.slice(0, 255));

  const output = new Uint8Array(2 + nameBytes.length + 2 + mimeBytes.length + bytes.length);
  const view = new DataView(output.buffer);
  let offset = 0;

  view.setUint16(offset, nameBytes.length, false);
  offset += 2;
  output.set(nameBytes, offset);
  offset += nameBytes.length;

  view.setUint16(offset, mimeBytes.length, false);
  offset += 2;
  output.set(mimeBytes, offset);
  offset += mimeBytes.length;

  output.set(bytes, offset);
  return output;
}

function deserializeFileBundle(bundle: Uint8Array): { fileName: string; mimeType: string; data: Uint8Array } {
  if (bundle.length < 4) {
    throw new Error('The hidden file container is incomplete or damaged.');
  }
  const view = new DataView(bundle.buffer, bundle.byteOffset, bundle.byteLength);
  let offset = 0;

  const nameLen = view.getUint16(offset, false);
  offset += 2;
  if (nameLen > 512 || offset + nameLen + 2 > bundle.length) {
    throw new Error('Could not read the hidden filename header.');
  }
  const rawName = textDecoder.decode(bundle.slice(offset, offset + nameLen));
  const fileName = sanitizeRecoveredFileName(rawName);
  offset += nameLen;

  const mimeLen = view.getUint16(offset, false);
  offset += 2;
  if (mimeLen > 512 || offset + mimeLen > bundle.length) {
    throw new Error('Could not read the hidden file type header.');
  }
  const rawMime = textDecoder.decode(bundle.slice(offset, offset + mimeLen));
  const mimeType = sanitizeRecoveredMimeType(rawMime);
  offset += mimeLen;

  const data = bundle.slice(offset);
  return { fileName, mimeType, data };
}

export function estimateFileBundleSize(file: File, encrypted: boolean): number {
  const safeName = sanitizeRecoveredFileName(file.name);
  const safeMime = sanitizeRecoveredMimeType(file.type);
  const nameBytes = textEncoder.encode(safeName.slice(0, 255)).length;
  const mimeBytes = textEncoder.encode(safeMime.slice(0, 255)).length;
  const base = 2 + nameBytes + 2 + mimeBytes + file.size;
  return base + (encrypted ? ENCRYPTION_OVERHEAD_BYTES : 0);
}

async function embedFrameIntoImage(
  image: HTMLImageElement,
  frame: Uint8Array,
  onProgress?: (pct: number, stage: string) => void,
): Promise<{ blob: Blob; width: number; height: number; capacityBytes: number }> {
  const width = image.naturalWidth || image.width;
  const height = image.naturalHeight || image.height;
  validateImageDimensions(width, height);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    throw new Error('Unable to initialize canvas rendering context.');
  }

  ctx.drawImage(image, 0, 0);
  const imageData = ctx.getImageData(0, 0, width, height);
  const data = imageData.data;

  const opaquePixels = countOpaquePixels(data);
  const { totalRawBytes, maxPayloadBytes } = getCapacityBytesFromOpaqueCount(opaquePixels);
  const capacityBytes = Math.min(maxPayloadBytes, MAX_PAYLOAD_BYTES);

  if (frame.length > totalRawBytes || frame.length - HEADER_BYTES > MAX_PAYLOAD_BYTES) {
    throw new Error(
      `This image can hold ${formatBytes(capacityBytes)}, but the payload needs ${formatBytes(frame.length - HEADER_BYTES)}. Choose a larger cover image or shorten your data.`,
    );
  }

  const totalBits = frame.length * 8;
  let bitIdx = 0;
  let pixelCursor = 0;
  const chunkBits = 96_000;

  while (bitIdx < totalBits) {
    const targetBit = Math.min(totalBits, bitIdx + chunkBits);

    while (bitIdx < targetBit && pixelCursor < data.length) {
      if (data[pixelCursor + 3] === 255) {
        for (let channel = 0; channel < 3 && bitIdx < targetBit; channel += 1) {
          const byteIndex = bitIdx >> 3;
          const bitOffset = 7 - (bitIdx & 7);
          const bit = (frame[byteIndex] >> bitOffset) & 1;
          data[pixelCursor + channel] = (data[pixelCursor + channel] & 0xfe) | bit;
          bitIdx += 1;
        }
      }
      pixelCursor += 4;
    }

    const ratio = bitIdx / totalBits;
    onProgress?.(Math.min(92, Math.round(25 + ratio * 67)), 'Embedding bits into pixels...');
    await yieldFrame();
  }

  onProgress?.(95, 'Exporting lossless PNG...');
  ctx.putImageData(imageData, 0, 0);

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (result) => {
        if (result) resolve(result);
        else reject(new Error('Failed to generate PNG output.'));
      },
      'image/png',
      1,
    );
  });

  onProgress?.(100, 'Complete');
  return { blob, width, height, capacityBytes };
}

/**
 * Safely reads `byteCount` bytes starting at `startByte` from opaque RGB LSBs.
 * Validates capacity against `totalAvailableBytes` BEFORE allocating output memory.
 */
function readBytesFromImageData(
  data: Uint8ClampedArray,
  byteCount: number,
  startByte: number,
  totalAvailableBytes: number,
): Uint8Array {
  if (
    !Number.isSafeInteger(byteCount) ||
    !Number.isSafeInteger(startByte) ||
    byteCount < 0 ||
    startByte < 0
  ) {
    throw new Error('Invalid hidden payload length detected in this image.');
  }

  if (byteCount > MAX_PAYLOAD_BYTES + HEADER_BYTES) {
    throw new Error('The declared payload exceeds the maximum allowed safety limit.');
  }

  if (startByte + byteCount > totalAvailableBytes) {
    throw new Error(
      'The image does not contain enough opaque pixels for the declared payload length.',
    );
  }

  const output = new Uint8Array(byteCount);
  const startBit = startByte * 8;
  const endBit = startBit + byteCount * 8;
  let currentBit = 0;

  for (let p = 0; p < data.length && currentBit < endBit; p += 4) {
    if (data[p + 3] !== 255) continue;

    for (let channel = 0; channel < 3 && currentBit < endBit; channel += 1) {
      if (currentBit >= startBit) {
        const outBit = currentBit - startBit;
        const outByte = outBit >> 3;
        const bit = data[p + channel] & 1;
        output[outByte] = (output[outByte] << 1) | bit;
      }
      currentBit += 1;
    }
  }

  if (currentBit < endBit) {
    throw new Error(
      'The image does not contain enough opaque pixels for the declared payload length.',
    );
  }

  return output;
}

export async function inspectStegoImage(image: HTMLImageElement): Promise<StegoHeaderInspection> {
  const width = image.naturalWidth || image.width;
  const height = image.naturalHeight || image.height;
  try {
    validateImageDimensions(width, height);
  } catch {
    return { found: false };
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return { found: false };

  ctx.drawImage(image, 0, 0);
  const imageData = ctx.getImageData(0, 0, width, height);
  const opaquePixels = countOpaquePixels(imageData.data);
  const { totalRawBytes, maxPayloadBytes } = getCapacityBytesFromOpaqueCount(opaquePixels);
  if (totalRawBytes < HEADER_BYTES) return { found: false };

  try {
    const header = readBytesFromImageData(imageData.data, HEADER_BYTES, 0, totalRawBytes);
    return parseHeader(header, maxPayloadBytes);
  } catch {
    return { found: false };
  }
}

export async function encodeTextToImage(params: {
  image: HTMLImageElement;
  message: string;
  password?: string;
  kdfStrength?: KdfStrength;
  onProgress?: (pct: number, stage: string) => void;
}): Promise<EncodedOutput> {
  const { image, message, password = '', kdfStrength = 'standard', onProgress } = params;
  const plainBytes = textEncoder.encode(message);

  let flags = 0;
  let payload: Uint8Array = plainBytes;

  if (password.length > 0) {
    onProgress?.(10, 'Encrypting message with AES-256-GCM...');
    await yieldFrame();
    payload = await encryptBytes(plainBytes, password, kdfStrength);
    flags |= FLAG_ENCRYPTED;
    if (kdfStrength === 'high') {
      flags |= FLAG_HIGH_KDF;
    }
  } else {
    onProgress?.(15, 'Preparing message payload...');
  }

  const frame = buildFrame(payload, flags);
  const { blob, width, height, capacityBytes } = await embedFrameIntoImage(image, frame, onProgress);

  return {
    blob,
    url: URL.createObjectURL(blob),
    width,
    height,
    bytesWritten: payload.length,
    capacityBytes,
    encrypted: password.length > 0,
  };
}

export async function encodeFileToImage(params: {
  image: HTMLImageElement;
  file: File;
  password: string;
  kdfStrength?: KdfStrength;
  onProgress?: (pct: number, stage: string) => void;
}): Promise<EncodedOutput> {
  const { image, file, password, kdfStrength = 'standard', onProgress } = params;
  validateDocumentFile(file);

  onProgress?.(8, 'Reading document bytes...');
  const arrayBuffer = await file.arrayBuffer();
  const rawBytes = new Uint8Array(arrayBuffer);
  const bundle = serializeFileBundle(file.name, file.type, rawBytes);

  let flags = FLAG_FILE;
  let payload: Uint8Array = bundle;

  if (password.length > 0) {
    onProgress?.(18, 'Encrypting document with AES-256-GCM...');
    await yieldFrame();
    payload = await encryptBytes(bundle, password, kdfStrength);
    flags |= FLAG_ENCRYPTED;
    if (kdfStrength === 'high') {
      flags |= FLAG_HIGH_KDF;
    }
  }

  const frame = buildFrame(payload, flags);
  const { blob, width, height, capacityBytes } = await embedFrameIntoImage(image, frame, onProgress);

  return {
    blob,
    url: URL.createObjectURL(blob),
    width,
    height,
    bytesWritten: payload.length,
    capacityBytes,
    encrypted: password.length > 0,
  };
}

export async function decodeFromImage(params: {
  image: HTMLImageElement;
  password?: string;
  onProgress?: (pct: number, stage: string) => void;
}): Promise<DecodedPayload> {
  const { image, password = '', onProgress } = params;
  onProgress?.(15, 'Scanning image pixels...');
  await yieldFrame();

  const width = image.naturalWidth || image.width;
  const height = image.naturalHeight || image.height;
  validateImageDimensions(width, height);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    throw new Error('Unable to access the HTML5 Canvas 2D context.');
  }

  ctx.drawImage(image, 0, 0);
  const imageData = ctx.getImageData(0, 0, width, height);
  const data = imageData.data;

  const opaquePixels = countOpaquePixels(data);
  const { totalRawBytes, maxPayloadBytes } = getCapacityBytesFromOpaqueCount(opaquePixels);
  if (totalRawBytes < HEADER_BYTES) {
    throw new Error(
      'This image does not have enough opaque pixels to contain a StegoVault payload.',
    );
  }

  const headerBytes = readBytesFromImageData(data, HEADER_BYTES, 0, totalRawBytes);
  const header = parseHeader(headerBytes, maxPayloadBytes);

  if (!header.found || header.payloadLength === undefined || header.payloadLength === 0) {
    throw new Error(
      'No valid StegoVault payload was detected in this image. Make sure you uploaded the original lossless PNG without resizing or re-compressing it.',
    );
  }

  const encrypted = Boolean(header.encrypted);
  const isFile = Boolean(header.isFile);
  const kdfStrength: KdfStrength = header.kdfStrength ?? 'standard';
  const formatVersion = header.version ?? FORMAT_VERSION_V2;

  if (encrypted && !password) {
    throw new Error(
      isFile
        ? 'This image contains a password-encrypted file. Please enter the encryption password to unlock it.'
        : 'This image contains a password-encrypted message. Please enter the encryption password to decrypt it.',
    );
  }

  onProgress?.(45, 'Extracting hidden payload bytes...');
  await yieldFrame();

  const payloadLength = header.payloadLength;
  // Capacity and MAX_PAYLOAD_BYTES are verified before allocating the output buffer.
  const payloadBytes = readBytesFromImageData(data, payloadLength, HEADER_BYTES, totalRawBytes);

  let finalBytes = payloadBytes;
  if (encrypted) {
    onProgress?.(75, 'Decrypting with AES-256-GCM...');
    await yieldFrame();
    finalBytes = await decryptBytes(payloadBytes, password, kdfStrength, formatVersion);
  }

  onProgress?.(100, 'Complete');

  if (isFile) {
    const fileBundle = deserializeFileBundle(finalBytes);
    return {
      kind: 'file',
      fileName: fileBundle.fileName,
      mimeType: fileBundle.mimeType,
      data: fileBundle.data,
      encrypted,
      kdfStrength,
      payloadBytes: payloadLength,
    };
  }

  return {
    kind: 'text',
    text: textDecoder.decode(finalBytes),
    encrypted,
    kdfStrength,
    payloadBytes: payloadLength,
  };
}
