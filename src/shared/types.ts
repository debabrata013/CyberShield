// ─────────────────────────────────────────────────────────────
// CyberShield — Shared Type Definitions
// Used across services, storage, and CLI layers.
// ─────────────────────────────────────────────────────────────

/** Event types written to the activity log */
export type LogEventType =
  | 'STARTED'
  | 'STOPPED'
  | 'DOMAIN_ADDED'
  | 'DOMAIN_REMOVED'
  | 'RESTORED'
  | 'ERROR'
  | 'SESSION_RECOVERED';

/** A single parsed log entry */
export interface LogEntry {
  ts: string;
  type: LogEventType;
  detail: string;
}

/** Application runtime state persisted to session.json */
export interface AppState {
  protectionActive: boolean;
  domains: string[];
  startedAt?: string;
  backupPath?: string;
}

/** Persistent data written to data.json */
export interface StoreData {
  domains: string[];
  categories: Record<string, string[]>;
  theme: 'default' | 'minimal';
}

/** Result of a batch domain validation */
export interface ValidationResult {
  valid: string[];
  invalid: string[];
}
