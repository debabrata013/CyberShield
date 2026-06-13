/**
 * settingsMenu.ts — Settings sub-menu
 */

import inquirer from 'inquirer';
import chalk from 'chalk';
import { getDataDir, getTheme, setTheme } from '../../storage/store.js';
import { isRoot, privilegeStatus } from '../../services/privilegeCheck.js';
import { getHostsPath }  from '../../services/hostsManager.js';
import { listBackups }   from '../../services/backupManager.js';
import { printSuccess, printInfo, printError } from '../ui/display.js';
import { pause } from '../ui/spinner.js';

export async function settingsMenu(): Promise<void> {
  while (true) {
    console.clear();
    console.log(chalk.bold.cyan('\n  🔧  Settings\n'));

    const { action } = await inquirer.prompt<{ action: string }>([
      {
        type:     'list',
        name:     'action',
        message:  'Settings:',
        choices:  [
          { name: `🎨  Color theme    (current: ${chalk.bold(getTheme())})`, value: 'theme' },
          { name: '📂  Show data directory',           value: 'datadir' },
          { name: '🔒  Check privilege status',        value: 'privilege' },
          { name: '🗂   List backup files',             value: 'backups' },
          { name: '🖥  Show hosts file path',          value: 'hostspath' },
          new inquirer.Separator(),
          { name: chalk.dim('← Back to Main Menu'),    value: 'back' },
        ],
      },
    ]);

    switch (action) {
      case 'theme':     await handleTheme();     break;
      case 'datadir':   handleDataDir();         await pause(); break;
      case 'privilege': handlePrivilege();       await pause(); break;
      case 'backups':   await handleBackups();   break;
      case 'hostspath': handleHostsPath();       await pause(); break;
      case 'back':      return;
    }
  }
}

async function handleTheme(): Promise<void> {
  const { theme } = await inquirer.prompt<{ theme: 'default' | 'minimal' }>([
    {
      type:    'list',
      name:    'theme',
      message: 'Select color theme:',
      choices: [
        { name: '🌈  Default (colorful)',   value: 'default' },
        { name: '⬛  Minimal (less color)', value: 'minimal' },
      ],
    },
  ]);
  setTheme(theme);
  printSuccess(`Theme set to "${theme}"`);
  await pause();
}

function handleDataDir(): void {
  const dir = getDataDir();
  console.log('');
  console.log(chalk.bold('  Data directory:'));
  console.log(chalk.cyan(`  ${dir}\n`));
  console.log(chalk.dim('  Contains: data.json, session.json, cybershield.log, backup files\n'));
}

function handlePrivilege(): void {
  console.log('');
  const status = privilegeStatus();
  if (isRoot()) {
    console.log(chalk.greenBright(`  ${status}\n`));
  } else {
    console.log(chalk.redBright(`  ${status}`));
    console.log(chalk.yellow('\n  Run with sudo to enable hosts file modifications:\n'));
    console.log(chalk.cyan('    sudo npm run dev\n'));
  }
}

async function handleBackups(): Promise<void> {
  console.clear();
  console.log(chalk.bold.cyan('\n  🗂   Backup Files\n'));

  const backups = listBackups();
  if (backups.length === 0) {
    printInfo('No backup files found. Backups are created when protection starts.');
  } else {
    backups.forEach((b, i) => {
      const name = b.split('/').pop() ?? b;
      console.log(chalk.dim(`  ${String(i + 1).padStart(2, ' ')}.`) + ' ' + chalk.white(name));
    });
    console.log('');
    console.log(chalk.dim(`  Total: ${backups.length} backup${backups.length !== 1 ? 's' : ''}`));
    console.log(chalk.dim(`  Location: ${getDataDir()}\n`));
  }

  await pause();
}

function handleHostsPath(): void {
  const p = getHostsPath();
  console.log('');
  console.log(chalk.bold('  Hosts file path:'));
  console.log(chalk.cyan(`  ${p}\n`));
}
