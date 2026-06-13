/**
 * logsMenu.ts — Activity logs sub-menu
 */

import inquirer from 'inquirer';
import chalk from 'chalk';
import { getLogs, clearLogs, logCount } from '../../services/logger.js';
import { printLogTable, printSuccess, printInfo } from '../ui/display.js';
import { pause } from '../ui/spinner.js';

export async function logsMenu(): Promise<void> {
  while (true) {
    console.clear();
    const total = logCount();
    console.log(chalk.bold.cyan('\n  📋  Activity Logs\n'));
    console.log(chalk.dim(`  Total entries on disk: ${total}\n`));

    const { action } = await inquirer.prompt<{ action: string }>([
      {
        type:     'list',
        name:     'action',
        message:  'Choose an action:',
        choices:  [
          { name: '📄  View Recent Logs (last 50)',  value: 'view50' },
          { name: '📄  View Last 100 Logs',          value: 'view100' },
          { name: '📄  View All Logs',               value: 'viewAll' },
          { name: '🗑   Clear All Logs',              value: 'clear' },
          new inquirer.Separator(),
          { name: chalk.dim('← Back to Main Menu'),  value: 'back' },
        ],
      },
    ]);

    switch (action) {
      case 'view50':   await handleView(50);    break;
      case 'view100':  await handleView(100);   break;
      case 'viewAll':  await handleView(9999);  break;
      case 'clear':    await handleClear();     break;
      case 'back':     return;
    }
  }
}

async function handleView(limit: number): Promise<void> {
  console.clear();
  const label = limit >= 9999 ? 'All' : `Last ${limit}`;
  console.log(chalk.bold.cyan(`\n  📋  ${label} Log Entries\n`));
  const logs = getLogs(limit);
  printLogTable(logs);
  await pause();
}

async function handleClear(): Promise<void> {
  const total = logCount();
  if (total === 0) {
    printInfo('Log file is already empty.');
    await pause();
    return;
  }

  const { confirmed } = await inquirer.prompt<{ confirmed: boolean }>([
    {
      type:    'confirm',
      name:    'confirmed',
      message: chalk.yellow(`Clear all ${total} log entr${total !== 1 ? 'ies' : 'y'}? This cannot be undone.`),
      default: false,
    },
  ]);

  if (confirmed) {
    clearLogs();
    printSuccess('All log entries cleared.');
  } else {
    printInfo('Cancelled — no logs were removed.');
  }

  await pause();
}
