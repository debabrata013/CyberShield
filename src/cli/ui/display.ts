/**
 * display.ts — Terminal output helpers
 *
 * Provides consistent formatting functions for:
 *   - Domain tables
 *   - Log tables
 *   - Status messages (success / error / warn / info)
 *   - Separators
 */

import chalk, { type ChalkInstance } from 'chalk';
import Table from 'cli-table3';
import type { LogEntry } from '../../shared/types.js';

// ── Log event styling ────────────────────────────────────────

const LOG_COLORS: Record<string, ChalkInstance> = {
  STARTED:           chalk.greenBright,
  STOPPED:           chalk.redBright,
  DOMAIN_ADDED:      chalk.cyanBright,
  DOMAIN_REMOVED:    chalk.yellowBright,
  RESTORED:          chalk.magentaBright,
  ERROR:             chalk.red,
  SESSION_RECOVERED: chalk.blueBright,
};

const LOG_ICONS: Record<string, string> = {
  STARTED:           '🟢',
  STOPPED:           '🔴',
  DOMAIN_ADDED:      '➕',
  DOMAIN_REMOVED:    '➖',
  RESTORED:          '🔄',
  ERROR:             '❌',
  SESSION_RECOVERED: '🔁',
};

// ── Domain table ─────────────────────────────────────────────

/**
 * Prints a formatted table of blocked domains.
 */
export function printDomainTable(domains: string[]): void {
  if (domains.length === 0) {
    console.log(chalk.yellow('  ⚠️   No domains in blocklist yet.\n'));
    return;
  }

  const table = new Table({
    head: [
      chalk.bold.cyan('  #'),
      chalk.bold.cyan('Domain'),
      chalk.bold.cyan('Also blocks'),
    ],
    style: { border: ['grey'], head: [] },
    colWidths: [5, 30, 34],
  });

  domains.forEach((d, i) => {
    table.push([
      chalk.dim(String(i + 1).padStart(2, ' ')),
      chalk.white(d),
      chalk.dim(`www.${d}`),
    ]);
  });

  console.log(table.toString());
  console.log(chalk.dim(`\n  Total: ${domains.length} domain(s)\n`));
}

// ── Log table ────────────────────────────────────────────────

/**
 * Prints a formatted, colour-coded log table.
 */
export function printLogTable(logs: LogEntry[]): void {
  if (logs.length === 0) {
    console.log(chalk.yellow('  ⚠️   No log entries found.\n'));
    return;
  }

  const table = new Table({
    head: [
      chalk.bold.cyan('Timestamp'),
      chalk.bold.cyan('Event'),
      chalk.bold.cyan('Detail'),
    ],
    style: { border: ['grey'], head: [] },
    colWidths: [22, 22, 38],
  });

  for (const entry of logs) {
    const colorFn = LOG_COLORS[entry.type] ?? chalk.white;
    const icon    = LOG_ICONS[entry.type]  ?? '•';
    table.push([
      chalk.dim(entry.ts),
      colorFn(`${icon} ${entry.type}`),
      chalk.white(entry.detail),
    ]);
  }

  console.log(table.toString());
  console.log(chalk.dim(`  Showing ${logs.length} entr${logs.length !== 1 ? 'ies' : 'y'}\n`));
}

// ── Status messages ──────────────────────────────────────────

export function printSuccess(msg: string): void {
  console.log(chalk.greenBright(`\n  ✅  ${msg}\n`));
}

export function printError(msg: string): void {
  console.log(chalk.redBright(`\n  ❌  ${msg}\n`));
}

export function printWarn(msg: string): void {
  console.log(chalk.yellowBright(`\n  ⚠️   ${msg}\n`));
}

export function printInfo(msg: string): void {
  console.log(chalk.cyanBright(`\n  ℹ️   ${msg}\n`));
}

// ── Separator ────────────────────────────────────────────────

export function separator(): void {
  console.log(chalk.dim('  ' + '─'.repeat(60)));
}

// ── Generic pause prompt ─────────────────────────────────────

export { pause } from './spinner.js';
