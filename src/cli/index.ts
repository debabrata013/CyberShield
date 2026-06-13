/**
 * index.ts — CyberShield CLI Entry Point
 *
 * Responsibilities:
 *  1. Verify admin / root privileges
 *  2. Detect and recover from unfinished sessions
 *  3. Register graceful-shutdown signal handlers
 *  4. Launch the main interactive menu
 */

import chalk from 'chalk';
import inquirer from 'inquirer';
import { assertRoot }           from '../services/privilegeCheck.js';
import { loadState, clearState, saveState } from '../services/sessionManager.js';
import { isProtectionActive, removeEntries } from '../services/hostsManager.js';
import { restore, verifyBackup }  from '../services/backupManager.js';
import { log }                  from '../services/logger.js';
import { printBanner }          from './ui/banner.js';
import { printSuccess, printError, printWarn } from './ui/display.js';
import { withSpinner }          from './ui/spinner.js';
import { mainMenu }             from './menus/mainMenu.js';

// ── Bootstrap ─────────────────────────────────────────────────

async function bootstrap(): Promise<void> {
  // ── Step 1: Privilege check ──────────────────────────────────
  assertRoot();

  // ── Step 2: Unfinished session recovery ──────────────────────
  const session = loadState();

  if (session?.protectionActive) {
    console.clear();
    printBanner();

    console.log(chalk.yellowBright.bold('  ⚠️   Unfinished Session Detected!\n'));
    console.log(
      chalk.dim('  CyberShield was closed while protection was active.\n') +
      chalk.dim('  The hosts file may still contain blocks.\n'),
    );

    const { recovery } = await inquirer.prompt<{ recovery: string }>([
      {
        type:     'list',
        name:     'recovery',
        message:  'How would you like to proceed?',
        choices:  [
          {
            name:  '🔄  Restore original hosts file (recommended)',
            value: 'restore',
          },
          {
            name:  '🟢  Re-enable protection with the same domains',
            value: 'reenable',
          },
          {
            name:  '🚪  Continue without changes',
            value: 'continue',
          },
        ],
      },
    ]);

    if (recovery === 'restore') {
      try {
        await withSpinner('Restoring hosts file from backup…', async () => {
          if (session.backupPath && verifyBackup(session.backupPath)) {
            restore(session.backupPath);
          } else {
            removeEntries(); // fallback: strip block without backup
          }
          clearState();
        }, '✅  Hosts file restored to original state');

        log('RESTORED', 'Restored from unfinished session on startup');
        printSuccess('Ready for a fresh start!');
      } catch (err) {
        printError(`Restore failed: ${err instanceof Error ? err.message : String(err)}`);
        log('ERROR', `Session recovery restore failed: ${err instanceof Error ? err.message : String(err)}`);
      }
      await sleep(1500);

    } else if (recovery === 'reenable') {
      // Keep the existing block active, just update the session timestamp
      saveState({ ...session, startedAt: new Date().toISOString() });
      log('SESSION_RECOVERED', `Re-enabled protection after restart (${session.domains.length} domains)`);
      printSuccess('Protection re-enabled. Continuing from previous session.');
      await sleep(1500);

    } else {
      // Continue without changes — clear stale session to avoid future false positives
      clearState();
    }
  }

  // ── Step 3: Graceful shutdown handlers ───────────────────────
  const gracefulShutdown = async (signal: string): Promise<void> => {
    console.log(chalk.yellowBright(`\n\n  Signal received: ${signal}. Cleaning up…\n`));

    const s = loadState();
    if (s?.protectionActive && isProtectionActive()) {
      try {
        if (s.backupPath && verifyBackup(s.backupPath)) {
          restore(s.backupPath);
        } else {
          removeEntries();
        }
        clearState();
        log('STOPPED', `Auto-restored on ${signal}`);
        console.log(chalk.greenBright('  ✅  Hosts file restored. Goodbye! 🛡\n'));
      } catch (err) {
        console.error(
          chalk.red(`  ❌  Failed to restore hosts file: ${err instanceof Error ? err.message : String(err)}\n`),
        );
        console.error(
          chalk.yellow('  ⚠️   You may need to manually restore your hosts file.\n'),
        );
      }
    } else {
      console.log(chalk.dim('  Goodbye! 🛡\n'));
    }

    process.exit(0);
  };

  process.on('SIGINT',  () => void gracefulShutdown('SIGINT'));
  process.on('SIGTERM', () => void gracefulShutdown('SIGTERM'));
  process.on('SIGHUP',  () => void gracefulShutdown('SIGHUP'));

  // Catch uncaught errors — attempt restore before dying
  process.on('uncaughtException', async (err) => {
    console.error(chalk.red(`\n  Uncaught error: ${err.message}`));
    log('ERROR', `Uncaught exception: ${err.message}`);
    await gracefulShutdown('uncaughtException');
  });

  // ── Step 4: Launch main menu ──────────────────────────────────
  await mainMenu();
}

// ── Helpers ───────────────────────────────────────────────────

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

// ── Run ───────────────────────────────────────────────────────

bootstrap().catch((err: unknown) => {
  console.error(
    chalk.red(`\n  Fatal startup error: ${err instanceof Error ? err.message : String(err)}\n`),
  );
  process.exit(1);
});
