import type { KdfStrength } from './settings';

const SALT_BYTES = 16;
const IV_BYTES = 12;
const AUTH_TAG_BYTES = 16;

export const ENCRYPTION_OVERHEAD_BYTES = SALT_BYTES + IV_BYTES + AUTH_TAG_BYTES; // 44 bytes

export const LEGACY_V1_ITERATIONS = {
  standard: 100_000,
  high: 250_000,
} as const;

export const V2_ITERATIONS = {
  standard: 600_000, // OWASP PBKDF2-HMAC-SHA256 recommendation
  high: 900_000,
} as const;

export function getIterations(strength: KdfStrength, formatVersion = 2): number {
  if (formatVersion === 1) {
    return strength === 'high' ? LEGACY_V1_ITERATIONS.high : LEGACY_V1_ITERATIONS.standard;
  }
  return strength === 'high' ? V2_ITERATIONS.high : V2_ITERATIONS.standard;
}

function getSubtle(): SubtleCrypto {
  if (!window.crypto || !window.crypto.subtle) {
    throw new Error('Your browser does not support Web Crypto AES-256-GCM encryption.');
  }
  return window.crypto.subtle;
}

async function deriveAesKey(
  password: string,
  salt: Uint8Array,
  iterations: number,
  usage: KeyUsage[],
): Promise<CryptoKey> {
  const subtle = getSubtle();
  const encoder = new TextEncoder();
  const passwordBytes = encoder.encode(password);

  const keyMaterial = await subtle.importKey('raw', passwordBytes, 'PBKDF2', false, ['deriveKey']);

  return subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt as BufferSource,
      iterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    {
      name: 'AES-GCM',
      length: 256,
    },
    false,
    usage,
  );
}

/**
 * Encrypts raw bytes with AES-256-GCM using a PBKDF2-SHA256 derived key.
 * Output layout: [16-byte salt][12-byte IV][ciphertext + 16-byte GCM tag]
 */
export async function encryptBytes(
  plaintext: Uint8Array,
  password: string,
  strength: KdfStrength = 'standard',
): Promise<Uint8Array> {
  const subtle = getSubtle();
  const salt = window.crypto.getRandomValues(new Uint8Array(SALT_BYTES));
  const iv = window.crypto.getRandomValues(new Uint8Array(IV_BYTES));
  const key = await deriveAesKey(password, salt, getIterations(strength, 2), ['encrypt']);

  const cipherBuffer = await subtle.encrypt(
    {
      name: 'AES-GCM',
      iv: iv as BufferSource,
      tagLength: 128,
    },
    key,
    plaintext as BufferSource,
  );

  const cipherBytes = new Uint8Array(cipherBuffer);
  const output = new Uint8Array(SALT_BYTES + IV_BYTES + cipherBytes.length);
  output.set(salt, 0);
  output.set(iv, SALT_BYTES);
  output.set(cipherBytes, SALT_BYTES + IV_BYTES);
  return output;
}

/**
 * Decrypts bytes created by `encryptBytes`.
 * Supports format version 2 (600k / 900k iterations) and legacy version 1 (100k / 250k iterations).
 * Throws a readable error if the password is incorrect or data was tampered with.
 */
export async function decryptBytes(
  encrypted: Uint8Array,
  password: string,
  strength: KdfStrength = 'standard',
  formatVersion = 2,
): Promise<Uint8Array> {
  if (encrypted.length <= ENCRYPTION_OVERHEAD_BYTES) {
    throw new Error('The encrypted payload appears truncated or corrupted.');
  }

  const subtle = getSubtle();
  const salt = encrypted.slice(0, SALT_BYTES);
  const iv = encrypted.slice(SALT_BYTES, SALT_BYTES + IV_BYTES);
  const cipherBytes = encrypted.slice(SALT_BYTES + IV_BYTES);
  const key = await deriveAesKey(
    password,
    salt,
    getIterations(strength, formatVersion),
    ['decrypt'],
  );

  try {
    const plainBuffer = await subtle.decrypt(
      {
        name: 'AES-GCM',
        iv: iv as BufferSource,
        tagLength: 128,
      },
      key,
      cipherBytes as BufferSource,
    );
    return new Uint8Array(plainBuffer);
  } catch {
    throw new Error('Decryption failed. Please check your password and try again.');
  }
}

export interface PasswordStrength {
  score: 0 | 1 | 2 | 3 | 4;
  label: string;
  tone: 'dim' | 'danger' | 'warn' | 'cyan' | 'success';
}

export function evaluatePasswordStrength(password: string): PasswordStrength {
  if (!password) {
    return { score: 0, label: 'Optional', tone: 'dim' };
  }

  let points = 0;
  if (password.length >= 8) points += 1;
  if (password.length >= 12) points += 1;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) points += 1;
  if (/\d/.test(password)) points += 1;
  if (/[^A-Za-z0-9]/.test(password)) points += 1;

  if (password.length < 6 || points <= 1) {
    return { score: 1, label: 'Weak', tone: 'danger' };
  }
  if (points === 2) {
    return { score: 2, label: 'Fair', tone: 'warn' };
  }
  if (points === 3 || points === 4) {
    return { score: 3, label: 'Strong', tone: 'cyan' };
  }
  return { score: 4, label: 'Very strong', tone: 'success' };
}
