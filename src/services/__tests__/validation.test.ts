import { describe, it, expect } from 'vitest';
import {
  isValidDomain,
  normalizeDomain,
  validateBatch,
  getValidationError,
} from '../validation.js';

// ── isValidDomain ──────────────────────────────────────────────

describe('isValidDomain', () => {
  describe('valid domains', () => {
    it.each([
      'youtube.com',
      'github.com',
      'sub.domain.co.uk',
      'my-site.org',
      'api.example.io',
      'x.com',
      'news.ycombinator.com',
    ])('accepts "%s"', (domain) => {
      expect(isValidDomain(domain)).toBe(true);
    });
  });

  describe('URLs with protocol', () => {
    it.each([
      'https://youtube.com',
      'http://youtube.com',
      'ftp://files.example.com',
    ])('rejects "%s"', (url) => {
      expect(isValidDomain(url)).toBe(false);
    });
  });

  describe('bare words (no dot)', () => {
    it.each(['abc', 'hello', 'localhost', 'test'])(
      'rejects "%s"',
      (word) => {
        expect(isValidDomain(word)).toBe(false);
      },
    );
  });

  describe('IP addresses', () => {
    it.each(['192.168.1.1', '127.0.0.1', '8.8.8.8', '0.0.0.0'])(
      'rejects "%s"',
      (ip) => {
        expect(isValidDomain(ip)).toBe(false);
      },
    );
  });

  describe('empty / whitespace', () => {
    it('rejects empty string', () => expect(isValidDomain('')).toBe(false));
    it('rejects whitespace', () => expect(isValidDomain('   ')).toBe(false));
  });

  describe('domains with paths/query strings', () => {
    it('rejects domain with trailing path', () => {
      expect(isValidDomain('youtube.com/watch?v=abc')).toBe(false);
    });
  });
});

// ── normalizeDomain ────────────────────────────────────────────

describe('normalizeDomain', () => {
  it('strips https:// protocol', () => {
    expect(normalizeDomain('https://youtube.com')).toBe('youtube.com');
  });

  it('strips http:// protocol', () => {
    expect(normalizeDomain('http://youtube.com')).toBe('youtube.com');
  });

  it('strips www. prefix', () => {
    expect(normalizeDomain('www.youtube.com')).toBe('youtube.com');
  });

  it('strips https:// and www. together', () => {
    expect(normalizeDomain('https://www.facebook.com')).toBe('facebook.com');
  });

  it('lowercases the result', () => {
    expect(normalizeDomain('YouTube.COM')).toBe('youtube.com');
  });

  it('trims leading/trailing whitespace', () => {
    expect(normalizeDomain('  youtube.com  ')).toBe('youtube.com');
  });

  it('strips trailing path', () => {
    expect(normalizeDomain('youtube.com/watch?v=dQw4w9WgXcQ')).toBe('youtube.com');
  });

  it('handles already-clean domains', () => {
    expect(normalizeDomain('github.com')).toBe('github.com');
  });
});

// ── validateBatch ──────────────────────────────────────────────

describe('validateBatch', () => {
  it('correctly splits valid and invalid domains', () => {
    const { valid, invalid } = validateBatch([
      'youtube.com',
      'abc',
      'github.com',
      'https://x.com',
      'reddit.com',
      '',
      '127.0.0.1',
    ]);

    expect(valid).toContain('youtube.com');
    expect(valid).toContain('github.com');
    expect(valid).toContain('reddit.com');
    expect(valid).toContain('x.com'); // normalised from https://x.com

    expect(invalid).toContain('abc');
    expect(invalid).not.toContain(''); // blank lines are skipped silently
  });

  it('deduplicates valid domains', () => {
    const { valid } = validateBatch(['youtube.com', 'www.youtube.com', 'https://youtube.com']);
    expect(valid.filter((d) => d === 'youtube.com')).toHaveLength(1);
  });

  it('handles an empty array', () => {
    const { valid, invalid } = validateBatch([]);
    expect(valid).toHaveLength(0);
    expect(invalid).toHaveLength(0);
  });
});

// ── getValidationError ─────────────────────────────────────────

describe('getValidationError', () => {
  it('returns message for empty input', () => {
    expect(getValidationError('')).toMatch(/empty/i);
  });

  it('returns message for http URL', () => {
    expect(getValidationError('https://youtube.com')).toMatch(/prefix/i);
  });

  it('returns message for IP address', () => {
    expect(getValidationError('192.168.1.1')).toMatch(/IP/i);
  });

  it('returns message for bare word', () => {
    expect(getValidationError('hello')).toMatch(/dot/i);
  });
});
