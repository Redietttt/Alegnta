import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { config } from '../config.js';

const ALGORITHM = 'aes-256-gcm';
const VERSION = 'v1';
const IV_BYTES = 12;

/**
 * Encrypts a single field with AES-256-GCM.
 * `associatedData` binds the ciphertext to one report and one column, so a
 * ciphertext copied into another row or column fails authentication.
 */
export function encryptField(plaintext, associatedData) {
  if (plaintext === undefined || plaintext === null || plaintext === '') return null;

  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(ALGORITHM, config.encryptionKey, iv);
  cipher.setAAD(Buffer.from(associatedData, 'utf8'));

  const ciphertext = Buffer.concat([cipher.update(String(plaintext), 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return [
    VERSION,
    iv.toString('base64url'),
    authTag.toString('base64url'),
    ciphertext.toString('base64url'),
  ].join('.');
}

/** Decrypt counterpart, used by report review tooling rather than the public API. */
export function decryptField(payload, associatedData) {
  if (!payload) return null;

  const [version, ivPart, tagPart, ciphertextPart] = String(payload).split('.');
  if (version !== VERSION || !ivPart || !tagPart || !ciphertextPart) {
    throw new Error('Unsupported ciphertext format');
  }

  const decipher = createDecipheriv(ALGORITHM, config.encryptionKey, Buffer.from(ivPart, 'base64url'));
  decipher.setAAD(Buffer.from(associatedData, 'utf8'));
  decipher.setAuthTag(Buffer.from(tagPart, 'base64url'));

  return Buffer.concat([
    decipher.update(Buffer.from(ciphertextPart, 'base64url')),
    decipher.final(),
  ]).toString('utf8');
}
