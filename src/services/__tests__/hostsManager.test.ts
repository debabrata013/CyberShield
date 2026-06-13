/**
 * hostsManager.test.ts
 *
 * Uses memfs to replace the real filesystem so we never touch /etc/hosts.
 * The vi.mock factory must return the *entire* fs module interface.
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { createFsFromVolume, Volume } from 'memfs';
import path from 'path';
import os from 'os';

// ── Create an in-memory volume shared across tests ────────────

const vol = new Volume();
const memFsModule = createFsFromVolume(vol);

// Provide every top-level export that Node's `fs` module has so that
// vitest's module replacement doesn't complain about missing exports.
vi.mock('fs', () => ({
  default:          memFsModule,
  ...memFsModule,
}));

// ── Import services AFTER the mock is set up ──────────────────

const {
  addEntries,
  removeEntries,
  isProtectionActive,
  getBlockedDomains,
  readHosts,
  getHostsPath,
} = await import('../hostsManager.js');

// ── Fixtures ──────────────────────────────────────────────────

const HOSTS_PATH = getHostsPath();

const ORIGINAL_HOSTS = `127.0.0.1   localhost
255.255.255.255 broadcasthost
::1             localhost
`;

// ── Tests ─────────────────────────────────────────────────────

describe('hostsManager', () => {
  beforeEach(() => {
    vol.reset();
    // Ensure parent directories exist
    const dir = path.dirname(HOSTS_PATH);
    try { vol.mkdirSync(dir, { recursive: true }); } catch { /* exists */ }
    vol.writeFileSync(HOSTS_PATH, ORIGINAL_HOSTS);
  });

  // ── addEntries ────────────────────────────────────────────────

  describe('addEntries', () => {
    it('adds CyberShield marker block', () => {
      addEntries(['youtube.com', 'facebook.com']);
      const content = readHosts();
      expect(content).toContain('# ── CyberShield BEGIN');
      expect(content).toContain('# ── CyberShield END');
    });

    it('adds 127.0.0.1 and ::1 entries for domain and www variant', () => {
      addEntries(['youtube.com']);
      const content = readHosts();
      expect(content).toContain('127.0.0.1 youtube.com');
      expect(content).toContain('127.0.0.1 www.youtube.com');
      expect(content).toContain('::1 youtube.com');
      expect(content).toContain('::1 www.youtube.com');
    });

    it('does not duplicate entries when called twice', () => {
      addEntries(['reddit.com']);
      addEntries(['reddit.com']);
      const content = readHosts();
      const count = (content.match(/127\.0\.0\.1 reddit\.com\b/g) ?? []).length;
      expect(count).toBe(1);
    });

    it('preserves original hosts content', () => {
      addEntries(['test.com']);
      const content = readHosts();
      expect(content).toContain('127.0.0.1   localhost');
      expect(content).toContain('::1             localhost');
    });

    it('does nothing when domains array is empty', () => {
      addEntries([]);
      const content = readHosts();
      expect(content).toBe(ORIGINAL_HOSTS);
    });
  });

  // ── removeEntries ─────────────────────────────────────────────

  describe('removeEntries', () => {
    it('removes the CyberShield block', () => {
      addEntries(['twitter.com']);
      removeEntries();
      const content = readHosts();
      expect(content).not.toContain('# ── CyberShield BEGIN');
      expect(content).not.toContain('127.0.0.1 twitter.com');
    });

    it('preserves all other host entries after removal', () => {
      addEntries(['twitter.com']);
      removeEntries();
      const content = readHosts();
      expect(content).toContain('127.0.0.1   localhost');
      expect(content).toContain('::1             localhost');
    });

    it('is a no-op when no block is present', () => {
      removeEntries();
      const content = readHosts();
      expect(content).toContain('127.0.0.1   localhost');
    });
  });

  // ── isProtectionActive ────────────────────────────────────────

  describe('isProtectionActive', () => {
    it('returns false when no block exists', () => {
      expect(isProtectionActive()).toBe(false);
    });

    it('returns true after addEntries', () => {
      addEntries(['example.com']);
      expect(isProtectionActive()).toBe(true);
    });

    it('returns false after removeEntries', () => {
      addEntries(['example.com']);
      removeEntries();
      expect(isProtectionActive()).toBe(false);
    });
  });

  // ── getBlockedDomains ─────────────────────────────────────────

  describe('getBlockedDomains', () => {
    it('returns empty array when no block', () => {
      expect(getBlockedDomains()).toEqual([]);
    });

    it('returns blocked domains without www. variants', () => {
      addEntries(['youtube.com', 'facebook.com']);
      const blocked = getBlockedDomains();
      expect(blocked).toContain('youtube.com');
      expect(blocked).toContain('facebook.com');
      expect(blocked).not.toContain('www.youtube.com');
    });

    it('does not return bypass prevention domains', () => {
      addEntries(['youtube.com']);
      const blocked = getBlockedDomains();
      expect(blocked).toEqual(['youtube.com']);
      expect(blocked).not.toContain('dns.google');
      expect(blocked).not.toContain('mask.icloud.com');
    });
  });
});
