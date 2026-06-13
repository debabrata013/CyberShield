/**
 * validation.ts — Domain input validation & normalisation
 *
 * Validates that a user-supplied string is a clean domain name.
 * Rejects: URLs with protocols, bare words, IP addresses, empty strings.
 */

import type { ValidationResult } from '../shared/types.js';

// ── Core validators ──────────────────────────────────────────

/**
 * Returns true if the input is a valid domain name.
 * The input should already be normalised (no protocol, no www).
 */
export function isValidDomain(input: string): boolean {
  if (!input || input.trim() === '') return false;

  const trimmed = input.trim();

  // Reject anything that still has a protocol
  if (/^https?:\/\//i.test(trimmed)) return false;
  if (/^ftp:\/\//i.test(trimmed)) return false;

  // Reject IP addresses (both IPv4 and simple numeric patterns)
  if (/^\d+\.\d+\.\d+\.\d+$/.test(trimmed)) return false;

  // Must contain at least one dot
  if (!trimmed.includes('.')) return false;

  // Must not contain spaces or slashes
  if (/[\s/]/.test(trimmed)) return false;

  // Standard domain name regex (labels separated by dots, valid TLD ≥ 2 chars)
  const domainRegex =
    /^(?:[a-zA-Z0-9](?:[a-zA-Z0-9\-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,}$/;

  return domainRegex.test(trimmed);
}

/**
 * Normalises a user-supplied domain:
 *  - Strips http(s):// and ftp:// protocols
 *  - Strips leading www.
 *  - Strips trailing paths (everything after the first /)
 *  - Lowercases and trims whitespace
 */
export function normalizeDomain(input: string): string {
  let d = input.trim().toLowerCase();

  // Strip protocol
  d = d.replace(/^https?:\/\//i, '');
  d = d.replace(/^ftp:\/\//i, '');

  // Strip trailing path/query/fragment
  d = d.replace(/[/?#].*$/, '');

  // Strip leading www.
  d = d.replace(/^www\./, '');

  return d.trim();
}

/**
 * Validates a batch of raw inputs.
 * Normalises each input first, then validates.
 *
 * @returns Object with `valid` (normalised) and `invalid` (original) arrays.
 */
export function validateBatch(inputs: string[]): ValidationResult {
  const valid: string[] = [];
  const invalid: string[] = [];

  for (const raw of inputs) {
    const trimmed = raw.trim();
    if (!trimmed) continue; // skip blank lines

    const normalised = normalizeDomain(trimmed);
    if (isValidDomain(normalised)) {
      if (!valid.includes(normalised)) { // deduplicate
        valid.push(normalised);
      }
    } else {
      invalid.push(raw);
    }
  }

  return { valid, invalid };
}

/**
 * Human-readable reason why a domain failed validation.
 * Useful for showing inline error messages in the CLI.
 */
export function getValidationError(input: string): string {
  const trimmed = input.trim();

  if (!trimmed) return 'Domain cannot be empty';
  if (/^https?:\/\//i.test(trimmed)) return 'Remove the "http(s)://" prefix — enter domain only';
  if (/^ftp:\/\//i.test(trimmed)) return 'Remove the "ftp://" prefix';
  if (/^\d+\.\d+\.\d+\.\d+$/.test(trimmed)) return 'IP addresses are not supported, use a domain name';
  if (!trimmed.includes('.')) return 'Must contain at least one dot (e.g. youtube.com)';
  if (/[\s/]/.test(trimmed)) return 'Must not contain spaces or slashes';

  return 'Invalid domain format — example: youtube.com';
}
