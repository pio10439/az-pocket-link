import { randomBytes } from 'node:crypto';

export const RESERVED_CODES = new Set(['api', 'healthz', 'readyz', 'metrics', 'error', 'version']);
const CODE_RE = /^[A-Za-z0-9_-]{3,16}$/;

export function isValidCode(code) {
  return typeof code === 'string' && CODE_RE.test(code) && !RESERVED_CODES.has(code.toLowerCase());
}

export function isValidUrl(value) {
  if (typeof value !== 'string' || value.length > 2048) return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function generateCode(length = 7) {
  return randomBytes(8).toString('base64url').slice(0, length);
}
