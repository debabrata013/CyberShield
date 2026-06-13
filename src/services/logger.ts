/**
 * logger.ts — Append-only activity log
 *
 * Writes structured log entries to ~/.cybershield/cybershield.log
 *
 * Format: [YYYY-MM-DD HH:mm:ss] EVENT_TYPE: detail message
 *
 * Example:
 *   [2026-06-12 20:33:05] STARTED: Protection enabled (3 domains)
 *   [2026-06-12 20:40:11] DOMAIN_ADDED: facebook.com
 *   [2026-06-12 21:00:00] STOPPED: Hosts file restored
 */

import fs from 'fs';
import path from 'path';
import { getDataDir } from '../storage/store.js';
import type { LogEntry, LogEventType } from '../shared/types.js';

// ── Path ──────────────────────────────────────────────────────

function getLogPath(): string {
  return path.join(getDataDir(), 'cybershield.log');
}

// ── Timestamp ────────────────────────────────────────────────

function now(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ` +
    `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
  );
}

// ── Public API ───────────────────────────────────────────────

/**
 * Appends a log entry to the log file.
 * Silently swallows write errors to avoid crashing the CLI on log failure.
 */
export function log(type: LogEventType, detail: string): void {
  const line = `[${now()}] ${type}: ${detail}\n`;
  try {
    fs.appendFileSync(getLogPath(), line, 'utf8');
  } catch {
    // Never crash the app because of a log failure
  }
}

/**
 * Returns the last `limit` log entries, most recent last.
 *
 * @param limit  — Maximum number of entries to return (default 50)
 */
export function getLogs(limit = 50): LogEntry[] {
  const logPath = getLogPath();
  if (!fs.existsSync(logPath)) return [];

  const content = fs.readFileSync(logPath, 'utf8');
  const allLines = content.split('\n').filter(Boolean);

  // Take the last `limit` lines (tail)
  const tail = allLines.slice(-limit);

  return tail.map((line): LogEntry => {
    // Parse: [YYYY-MM-DD HH:mm:ss] EVENT_TYPE: detail
    const match = line.match(/^\[(.+?)\] ([A-Z_]+): (.*)$/);
    if (!match) {
      return { ts: now(), type: 'ERROR', detail: line };
    }
    return {
      ts:     match[1] ?? '',
      type:   (match[2] ?? 'ERROR') as LogEventType,
      detail: match[3] ?? '',
    };
  });
}

/**
 * Truncates the log file (removes all entries).
 */
export function clearLogs(): void {
  const logPath = getLogPath();
  if (fs.existsSync(logPath)) {
    fs.writeFileSync(logPath, '', 'utf8');
  }
}

/**
 * Returns total number of log entries.
 */
export function logCount(): number {
  const logPath = getLogPath();
  if (!fs.existsSync(logPath)) return 0;
  const content = fs.readFileSync(logPath, 'utf8');
  return content.split('\n').filter(Boolean).length;
}
