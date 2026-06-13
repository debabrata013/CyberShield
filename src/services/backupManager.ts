/**
 * backupManager.ts — Hosts file backup & restore
 *
 * Creates timestamped backups of the original hosts file before
 * any modifications.  Restore safely overwrites the current hosts
 * file with the backed-up original.
 *
 * Backup location: ~/.cybershield/hosts.backup.<ISO-timestamp>
 */

import fs from 'fs';
import path from 'path';
import { getHostsPath } from './hostsManager.js';
import { getDataDir } from '../storage/store.js';

// ── Backup creation ──────────────────────────────────────────

/**
 * Creates a timestamped backup of the current hosts file.
 *
 * @returns Absolute path of the created backup file.
 * @throws  If the hosts file cannot be read.
 */
export function createBackup(): string {
  const dataDir = getDataDir();
  const ts = new Date().toISOString().replace(/[:.]/g, '-');
  const backupPath = path.join(dataDir, `hosts.backup.${ts}`);

  const original = fs.readFileSync(getHostsPath(), 'utf8');
  fs.writeFileSync(backupPath, original, 'utf8');

  return backupPath;
}

// ── Backup verification ──────────────────────────────────────

/**
 * Verifies that a backup file exists and contains non-empty content.
 *
 * @param backupPath  — Absolute path to the backup file.
 */
export function verifyBackup(backupPath: string): boolean {
  if (!backupPath) return false;
  if (!fs.existsSync(backupPath)) return false;

  try {
    const content = fs.readFileSync(backupPath, 'utf8');
    return content.trim().length > 0;
  } catch {
    return false;
  }
}

// ── Restore ──────────────────────────────────────────────────

/**
 * Restores the hosts file from a previously created backup.
 *
 * @param backupPath  — Absolute path to the backup file.
 * @throws If the backup is missing or empty.
 */
export function restore(backupPath: string): void {
  if (!verifyBackup(backupPath)) {
    throw new Error(
      `Backup not found or is empty: ${backupPath}\n` +
      `Run "Emergency Restore" to manually strip CyberShield entries.`,
    );
  }

  const content = fs.readFileSync(backupPath, 'utf8');
  fs.writeFileSync(getHostsPath(), content, { encoding: 'utf8', mode: 0o644 });
}

// ── Backup discovery ─────────────────────────────────────────

/**
 * Finds the most recently created backup file in the data directory.
 *
 * @returns Absolute path of the latest backup, or null if none found.
 */
export function getLatestBackup(): string | null {
  const dataDir = getDataDir();
  if (!fs.existsSync(dataDir)) return null;

  const backups = fs
    .readdirSync(dataDir)
    .filter((f) => f.startsWith('hosts.backup.'))
    .sort()   // ISO timestamps sort lexicographically == chronologically
    .reverse();

  return backups.length > 0 ? path.join(dataDir, backups[0]!) : null;
}

/**
 * Lists all backup files in the data directory, newest first.
 */
export function listBackups(): string[] {
  const dataDir = getDataDir();
  if (!fs.existsSync(dataDir)) return [];

  return fs
    .readdirSync(dataDir)
    .filter((f) => f.startsWith('hosts.backup.'))
    .sort()
    .reverse()
    .map((f) => path.join(dataDir, f));
}
