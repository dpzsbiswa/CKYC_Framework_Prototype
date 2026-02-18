import crypto from 'crypto';
import { config } from '../config/env.js';

/**
 * Hash NID with pepper
 */
export function hashNid(nid) {
  const combined = nid + config.nid.pepper;
  return crypto.createHash('sha256').update(combined).digest('hex');
}

/**
 * Mask NID (show only last 4 digits)
 */
export function maskNid(nid) {
  if (!nid || nid.length < 4) return '********';
  return '*'.repeat(Math.max(0, nid.length - 4)) + nid.slice(-4);
}

/**
 * Encrypt payload using AES-256-GCM
 */
export function encryptPayload(data) {
  const key = Buffer.from(config.encryption.key, 'hex');
  if (key.length !== 32) {
    throw new Error('DATA_ENCRYPTION_KEY must be 32 bytes (64 hex chars)');
  }

  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);

  const encrypted = Buffer.concat([
    cipher.update(JSON.stringify(data), 'utf8'),
    cipher.final(),
  ]);

  const authTag = cipher.getAuthTag();

  // Combine iv + authTag + encrypted data
  const combined = Buffer.concat([iv, authTag, encrypted]);
  return combined.toString('base64');
}

/**
 * Decrypt payload using AES-256-GCM
 */
export function decryptPayload(encryptedBase64) {
  const key = Buffer.from(config.encryption.key, 'hex');
  if (key.length !== 32) {
    throw new Error('DATA_ENCRYPTION_KEY must be 32 bytes (64 hex chars)');
  }

  const combined = Buffer.from(encryptedBase64, 'base64');
  const iv = combined.slice(0, 16);
  const authTag = combined.slice(16, 32);
  const encrypted = combined.slice(32);

  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(authTag);

  const decrypted = Buffer.concat([
    decipher.update(encrypted),
    decipher.final(),
  ]);

  return JSON.parse(decrypted.toString('utf8'));
}

/**
 * Hash OTP code
 */
export function hashOtp(code) {
  return crypto.createHash('sha256').update(code).digest('hex');
}

/**
 * Hash token
 */
export function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

/**
 * Generate random token
 */
export function generateToken(length = 32) {
  return crypto.randomBytes(length).toString('hex');
}
