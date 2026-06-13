/**
 * backupManager.test.ts
 *
 * Uses memfs to replace the real filesystem so we never touch /etc/hosts.
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { createFsFromVolume, Volume } from 'memfs';
import path from 'path';
import os from 'os';

// ── In-memory volume ──────────────────────────────────────────

const vol = new Volume();
const memFsModule = createFsFromVolume(vol);

vi.mock('fs', () => ({
  default: memFsModule,
  ...memFsModule,
}));

// ── Import after mock ─────────────────────────────────────────

const { createBackup, verifyBackup, restore, getLatestBackup, listBackups } =
  await import('../backupManager.js');

const { getHostsPath } = await import('../hostsManager.js');

// ── Fixtures ──────────────────────────────────────────────────

const HOSTS_PATH = getHostsPath();
const DATA_DIR   = path.join(os.homedir(), '.cybershield');
const ORIGINAL   = '127.0.0.1 localhost\n::1 localhost\n';

describe('backupManager', () => {
  beforeEach(() => {
    vol.reset();
    // Ensure directories exist
    try { vol.mkdirSync(path.dirname(HOSTS_PATH), { recursive: true }); } catch { /* exists */ }
    try { vol.mkdirSync(DATA_DIR, { recursive: true }); } catch { /* exists */ }
    vol.writeFileSync(HOSTS_PATH, ORIGINAL);
  });

  // ── createBackup ──────────────────────────────────────────────

  describe('createBackup', () => {
    it('returns path containing "hosts.backup."', () => {
      const p = createBackup();
      expect(p).toContain('hosts.backup.');
    });

    it('backup content matches the original hosts file', () => {
      const p = createBackup();
      const content = vol.readFileSync(p, 'utf8') as string;
      expect(content).toBe(ORIGINAL);
    });
  });

  // ── verifyBackup ──────────────────────────────────────────────

  describe('verifyBackup', () => {
    it('returns true for a valid backup', () => {
      const p = createBackup();
      expect(verifyBackup(p)).toBe(true);
    });

    it('returns false for a non-existent path', () => {
      expect(verifyBackup('/does/not/exist')).toBe(false);
    });

    it('returns false for an empty string', () => {
      expect(verifyBackup('')).toBe(false);
    });

    it('returns false for an empty backup file', () => {
      const emptyPath = path.join(DATA_DIR, 'hosts.backup.empty');
      vol.writeFileSync(emptyPath, '');
      expect(verifyBackup(emptyPath)).toBe(false);
    });
  });

  // ── restore ───────────────────────────────────────────────────

  describe('restore', () => {
    it('restores the original content to the hosts file', () => {
      const backupPath = createBackup();

      // Corrupt the hosts file
      vol.writeFileSync(HOSTS_PATH, '127.0.0.1 evil.com\n');

      restore(backupPath);

      const content = vol.readFileSync(HOSTS_PATH, 'utf8') as string;
      expect(content).toBe(ORIGINAL);
    });

    it('throws if backup does not exist', () => {
      expect(() => restore('/nonexistent/backup')).toThrow();
    });
  });

  // ── getLatestBackup ───────────────────────────────────────────

  describe('getLatestBackup', () => {
    it('returns null when no backups exist', () => {
      expect(getLatestBackup()).toBeNull();
    });

    it('returns a path after createBackup', () => {
      createBackup();
      const latest = getLatestBackup();
      expect(latest).not.toBeNull();
      expect(latest).toContain('hosts.backup.');
    });
  });

  // ── listBackups ───────────────────────────────────────────────

  describe('listBackups', () => {
    it('returns empty array when no backups', () => {
      expect(listBackups()).toEqual([]);
    });

    it('returns at least one entry after createBackup', () => {
      createBackup();
      const list = listBackups();
      expect(list.length).toBeGreaterThanOrEqual(1);
    });
  });
});
