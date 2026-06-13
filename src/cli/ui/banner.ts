/**
 * banner.ts — ASCII art banner & status box
 *
 * Renders the CyberShield header using figlet + gradient-string,
 * and a boxen status panel showing protection state.
 */

import figlet from 'figlet';
import gradient from 'gradient-string';
import chalk from 'chalk';
import boxen from 'boxen';
import type { AppState } from '../../shared/types.js';

// ── Banner ────────────────────────────────────────────────────

/** Prints the full CyberShield ASCII art header */
export function printBanner(): void {
  const ascii = figlet.textSync('CyberShield', {
    font: 'ANSI Shadow',
    horizontalLayout: 'default',
  });

  // Green → cyan gradient for a cybersecurity feel
  console.log('\n' + gradient.teen(ascii));
  console.log(chalk.dim('  ' + '─'.repeat(58)));
  console.log(
    chalk.dim('  ') +
    chalk.bold.white('Cross-Platform Website Blocking Tool') +
    chalk.dim(' │ v1.0.0'),
  );
  console.log(chalk.dim('  ' + '─'.repeat(58)) + '\n');
}

// ── Status box ────────────────────────────────────────────────

/**
 * Renders a bordered status panel showing:
 *   - Protection active / inactive
 *   - Number of domains blocked
 *   - Time elapsed (if active)
 */
export function printStatusBox(state: AppState | null): void {
  const isActive   = state?.protectionActive ?? false;
  const count      = state?.domains.length ?? 0;
  const startedAt  = state?.startedAt;

  const statusLine = isActive
    ? chalk.greenBright.bold('  🟢  PROTECTION ACTIVE  ')
    : chalk.redBright.bold('  🔴  PROTECTION INACTIVE');

  const countLine = isActive
    ? chalk.white(`  Blocking ${chalk.bold.cyan(count)} domain${count !== 1 ? 's' : ''}`)
    : chalk.dim(`  ${count} domain${count !== 1 ? 's' : ''} in list (not active)`);

  const elapsed = isActive && startedAt
    ? chalk.dim(`  Active for: ${getElapsed(startedAt)}`)
    : '';

  const content = [statusLine, countLine, elapsed].filter(Boolean).join('\n');

  console.log(
    boxen(content, {
      padding:         { top: 0, bottom: 0, left: 1, right: 2 },
      margin:          { top: 0, bottom: 1, left: 2, right: 0 },
      borderStyle:     isActive ? 'round' : 'single',
      borderColor:     isActive ? 'green' : 'red',
      title:           isActive
                         ? chalk.green.bold(' ⚡ CyberShield ')
                         : chalk.red.bold(' 🛡  CyberShield '),
      titleAlignment:  'center',
    }),
  );
}

// ── Helpers ───────────────────────────────────────────────────

function getElapsed(startedAt: string): string {
  const diff    = Date.now() - new Date(startedAt).getTime();
  const seconds = Math.floor(diff / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours   = Math.floor(minutes / 60);

  if (hours   > 0) return `${hours}h ${minutes % 60}m`;
  if (minutes > 0) return `${minutes}m ${seconds % 60}s`;
  return `${seconds}s`;
}
