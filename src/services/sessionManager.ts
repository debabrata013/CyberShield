/**
 * sessionManager.ts — Persistent session state
 *
 * Tracks whether protection is active across process restarts.
 * Written to ~/.cybershield/session.json.
 *
 * On startup, CyberShield reads this file to detect if the previous
 * session ended unexpectedly (e.g. power loss, kill -9) while protection
 * was still active, and prompts the user for recovery.
 */

import fs from 'fs';
import path from 'path';
import { getDataDir } from '../storage/store.js';
import type { AppState } from '../shared/types.js';

// ── Path ──────────────────────────────────────────────────────

function getSessionPath(): string {
  return path.join(getDataDir(), 'session.json');
}

// ── Public API ───────────────────────────────────────────────

/**
 * Persists the current application state to disk.
 * Called whenever state changes (protection start/stop, domain changes).
 */
export function saveState(state: AppState): void {
  fs.writeFileSync(
    getSessionPath(),
    JSON.stringify(state, null, 2),
    'utf8',
  );
}

/**
 * Reads the persisted state.
 *
 * @returns AppState if a session file exists, null otherwise.
 */
export function loadState(): AppState | null {
  const p = getSessionPath();
  if (!fs.existsSync(p)) return null;

  try {
    const raw = fs.readFileSync(p, 'utf8');
    return JSON.parse(raw) as AppState;
  } catch {
    return null;
  }
}

/**
 * Clears the session file.
 * Called after protection is cleanly stopped or hosts file restored.
 */
export function clearState(): void {
  const p = getSessionPath();
  if (fs.existsSync(p)) {
    fs.unlinkSync(p);
  }
}

/**
 * Returns true if a previous session was active but not cleanly stopped.
 * Used on startup to trigger the recovery prompt.
 */
export function hasUnfinishedSession(): boolean {
  const state = loadState();
  return state?.protectionActive === true;
}
