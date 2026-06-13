/**
 * mainMenu.ts — Top-level interactive menu
 *
 * The main loop that drives the entire CyberShield CLI.
 * Runs indefinitely until the user selects Quit.
 */

import inquirer from 'inquirer';
import chalk from 'chalk';
import boxen from 'boxen';
import {
  isProtectionActive,
  addEntries,
  removeEntries,
  flushDnsCache,
} from '../../services/hostsManager.js';
import {
  createBackup,
  restore,
  verifyBackup,
} from '../../services/backupManager.js';
import { log } from '../../services/logger.js';
import { saveState, clearState, loadState } from '../../services/sessionManager.js';
import { getDomains } from '../../storage/store.js';
import { printSuccess, printError, printWarn } from '../ui/display.js';
import { withSpinner, pause } from '../ui/spinner.js';
import { printBanner, printStatusBox } from '../ui/banner.js';
import { domainMenu } from './domainMenu.js';
import { logsMenu } from './logsMenu.js';
import { settingsMenu } from './settingsMenu.js';

// ── Main loop ─────────────────────────────────────────────────

export async function mainMenu(): Promise<void> {
  while (true) {
    console.clear();
    printBanner();

    // Build status from persisted session + current domains list
    const session = loadState();
    const domains = getDomains();
    const isActive = isProtectionActive();

    printStatusBox(
      session
        ? { ...session, protectionActive: isActive, domains }
        : { protectionActive: isActive, domains },
    );

    // ── Choices ─────────────────────────────────────────────
    const toggleChoice = isActive
      ? { name: chalk.red('🔴  Stop Protection'), value: 'stop' }
      : { name: chalk.greenBright('🟢  Start Protection'), value: 'start' };

    const { action } = await inquirer.prompt<{ action: string }>([
      {
        type: 'list',
        name: 'action',
        message: chalk.bold('What would you like to do?'),
        pageSize: 12,
        choices: [
          toggleChoice,
          new inquirer.Separator(),
          { name: chalk.cyan('🌐  Manage Domains   →'), value: 'domains' },
          { name: chalk.cyan('📋  View Logs        →'), value: 'logs' },
          { name: chalk.cyan('🔧  Settings         →'), value: 'settings' },
          new inquirer.Separator(),
          { name: chalk.red.bold('🚨  Emergency Restore'), value: 'restore' },
          new inquirer.Separator(),
          { name: chalk.gray('❌  Quit'), value: 'quit' },
        ],
      },
    ]);

    // ── Dispatch ─────────────────────────────────────────────
    switch (action) {
      case 'start': await handleStart(); break;
      case 'stop': await handleStop(); break;
      case 'domains': await domainMenu(); break;
      case 'logs': await logsMenu(); break;
      case 'settings': await settingsMenu(); break;
      case 'restore': await handleEmergencyRestore(); break;
      case 'quit': await handleQuit(); return;
    }
  }
}

// ── Action handlers ───────────────────────────────────────────

async function handleStart(): Promise<void> {
  const domains = getDomains();

  if (domains.length === 0) {
    printWarn('No domains in blocklist! Add domains first via "Manage Domains".');
    await pause();
    return;
  }

  try {
    let backupPath = '';

    await withSpinner('Creating hosts file backup…', async () => {
      backupPath = createBackup();
    }, '✅  Backup created');

    await withSpinner(`Blocking ${domains.length} domain(s)…`, async () => {
      addEntries(domains);
      saveState({
        protectionActive: true,
        domains,
        startedAt: new Date().toISOString(),
        backupPath,
      });
    }, `✅  Protection enabled — ${domains.length} domain(s) blocked`);

    // ── Safari fix: flush DNS cache + kill WebKit network process ──────────────────
    await withSpinner(
      'Flushing DNS cache & closing Safari\'s open connections…',
      async () => { flushDnsCache(); },
      '✅  Safari fixed — blocks active in ALL browsers (including open tabs)',
    );

    log('STARTED', `Protection enabled (${domains.length} domains) — DNS cache flushed`);
    printSuccess('All listed domains now redirect to loopback addresses');

    // ── Print browser bypass guidelines ─────────────────────────────
    const infoText = [
      chalk.bold.yellow('⚠️  Cross-Browser Protection Guidelines:'),
      '',
      chalk.cyan('🖥  Safari & Native macOS Apps:'),
      `   If websites still load, iCloud Private Relay is bypassing the hosts file.`,
      `   Disable it at: ${chalk.underline.white('System Settings > [Your Name] > iCloud > Private Relay > Off')}`,
      '',
      chalk.cyan('🌐  Google Chrome / Chromium Browsers:'),
      `   Enterprise policies have been temporarily applied to disable Secure DNS (DoH).`,
      `   If blocking isn't active, restart Google Chrome or visit ${chalk.underline.white('chrome://policy')}`,
      `   and click "Reload Policies" to apply the changes.`,
    ].join('\n');

    console.log(
      '\n' +
      boxen(infoText, {
        padding: 1,
        margin: 0,
        borderStyle: 'round',
        borderColor: 'yellow',
      }) +
      '\n'
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    log('ERROR', `Failed to start: ${msg}`);
    printError(`Could not enable protection: ${msg}`);
  }

  await pause();
}

async function handleStop(): Promise<void> {
  const session = loadState();

  try {
    await withSpinner('Restoring hosts file…', async () => {
      if (session?.backupPath && verifyBackup(session.backupPath)) {
        restore(session.backupPath);
      } else {
        // Fallback: strip CyberShield block without a backup
        removeEntries();
      }
      clearState();
    }, '✅  Hosts file restored');

    // ── Safari fix: restore open connections too ─────────────────────────────────
    await withSpinner(
      'Flushing DNS cache & restoring Safari connections…',
      async () => { flushDnsCache(); },
      '✅  DNS cache flushed — all browsers (including open Safari tabs) restored',
    );

    log('STOPPED', 'Protection disabled, hosts file restored, DNS cache flushed');
    printSuccess('Protection stopped. All websites are accessible again.');
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    log('ERROR', `Failed to stop: ${msg}`);
    printError(`Could not stop protection: ${msg}`);
  }

  await pause();
}

async function handleEmergencyRestore(): Promise<void> {
  const { confirmed } = await inquirer.prompt<{ confirmed: boolean }>([
    {
      type: 'confirm',
      name: 'confirmed',
      message: chalk.red('⚠️  Immediately restore the original hosts file?'),
      default: false,
    },
  ]);

  if (!confirmed) return;

  const session = loadState();

  try {
    await withSpinner('Emergency restore…', async () => {
      if (session?.backupPath && verifyBackup(session.backupPath)) {
        restore(session.backupPath);
      } else {
        removeEntries();
      }
      clearState();
    }, '✅  Hosts file restored to original state');

    // ── Safari fix ────────────────────────────────────────────────────────────
    await withSpinner(
      'Flushing DNS cache…',
      async () => { flushDnsCache(); },
      '✅  DNS cache flushed',
    );

    log('RESTORED', 'Emergency restore performed, DNS cache flushed');
    printSuccess('Hosts file has been restored successfully.');
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    log('ERROR', `Emergency restore failed: ${msg}`);
    printError(`Restore failed: ${msg}`);
  }

  await pause();
}

async function handleQuit(): Promise<void> {
  const session = loadState();

  if (session?.protectionActive && isProtectionActive()) {
    const { stopFirst } = await inquirer.prompt<{ stopFirst: boolean }>([
      {
        type: 'confirm',
        name: 'stopFirst',
        message: chalk.yellow('⚠️  Protection is still active. Stop it before quitting?'),
        default: true,
      },
    ]);
    if (stopFirst) await handleStop();
  }

  console.log(chalk.dim('\n  Goodbye! Stay safe. 🛡\n'));
  process.exit(0);
}
