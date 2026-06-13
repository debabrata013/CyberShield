/**
 * privilegeCheck.ts — Admin / root privilege detection
 *
 * The hosts file is a protected system resource that requires:
 *   - macOS / Linux : root (UID 0)
 *   - Windows       : Administrator session
 *
 * This module detects the privilege level and exits with a helpful
 * message if CyberShield is not running with sufficient permissions.
 */

import { execSync } from 'child_process';

/**
 * Returns true when the current process has write access
 * to the system hosts file.
 */
export function isRoot(): boolean {
  if (process.platform === 'win32') {
    // On Windows, try running `net session` — only succeeds as Admin
    try {
      execSync('net session', { stdio: 'pipe' });
      return true;
    } catch {
      return false;
    }
  }

  // On Unix-like systems check UID directly
  return process.getuid?.() === 0;
}

/**
 * Asserts that the process is running with elevated privileges.
 * Exits immediately with a clear, instructional error if not.
 */
export function assertRoot(): void {
  if (isRoot()) return;

  const lines = [
    '',
    '  ╔═══════════════════════════════════════════════════╗',
    '  ║   ❌  Administrator privileges required            ║',
    '  ╚═══════════════════════════════════════════════════╝',
    '',
    '  CyberShield modifies the system hosts file, which',
    '  requires root / Administrator permissions.',
    '',
  ];

  if (process.platform === 'win32') {
    lines.push('  ▶  Right-click your terminal and choose');
    lines.push('     "Run as Administrator", then try again.');
  } else {
    lines.push('  ▶  Run with sudo:');
    lines.push('');
    lines.push('       sudo npm run dev');
    lines.push('');
    lines.push('     or, after building:');
    lines.push('');
    lines.push('       sudo node dist/cli/index.js');
  }

  lines.push('');
  console.error(lines.join('\n'));
  process.exit(1);
}

/** Returns a human-readable privilege status string */
export function privilegeStatus(): string {
  return isRoot()
    ? '✅  Running as root / Administrator'
    : '❌  Not elevated — write to hosts file will fail';
}
