/**
 * domainMenu.ts — Domain management sub-menu
 *
 * Allows adding, removing, listing, importing, exporting, and
 * browsing domains by pre-set category.
 */

import inquirer from 'inquirer';
import chalk from 'chalk';
import fs from 'fs';
import path from 'path';
import os from 'os';
import {
  getDomains,
  addDomain,
  removeDomain,
  getCategories,
} from '../../storage/store.js';
import {
  isValidDomain,
  normalizeDomain,
  validateBatch,
  getValidationError,
} from '../../services/validation.js';
import { log } from '../../services/logger.js';
import {
  printSuccess,
  printError,
  printWarn,
  printInfo,
  printDomainTable,
} from '../ui/display.js';
import { pause } from '../ui/spinner.js';

// ── Sub-menu loop ─────────────────────────────────────────────

export async function domainMenu(): Promise<void> {
  while (true) {
    console.clear();

    const domains = getDomains();
    console.log(chalk.bold.cyan('\n  🌐  Domain Management\n'));
    console.log(
      chalk.dim(`  Blocklist contains `) +
      chalk.bold.white(String(domains.length)) +
      chalk.dim(` domain${domains.length !== 1 ? 's' : ''}\n`),
    );

    const { action } = await inquirer.prompt<{ action: string }>([
      {
        type:     'list',
        name:     'action',
        message:  'Choose an action:',
        pageSize: 10,
        choices:  [
          { name: '➕  Add Domain',                value: 'add' },
          { name: '➖  Remove Domain',             value: 'remove' },
          { name: '📋  List All Blocked Domains',  value: 'list' },
          { name: '📁  Import from .txt file',     value: 'import' },
          { name: '💾  Export to .txt file',       value: 'export' },
          { name: '🏷   Browse by Category',       value: 'category' },
          new inquirer.Separator(),
          { name: chalk.dim('← Back to Main Menu'),value: 'back' },
        ],
      },
    ]);

    switch (action) {
      case 'add':      await handleAdd();      break;
      case 'remove':   await handleRemove();   break;
      case 'list':     await handleList();     break;
      case 'import':   await handleImport();   break;
      case 'export':   await handleExport();   break;
      case 'category': await handleCategory(); break;
      case 'back':     return;
    }
  }
}

// ── Handlers ──────────────────────────────────────────────────

async function handleAdd(): Promise<void> {
  const { rawInput } = await inquirer.prompt<{ rawInput: string }>([
    {
      type:    'input',
      name:    'rawInput',
      message: 'Enter domain to block (e.g. facebook.com):',
      validate(val: string) {
        if (!val.trim()) return 'Domain cannot be empty';
        const normalised = normalizeDomain(val);
        if (!isValidDomain(normalised)) {
          return getValidationError(val);
        }
        return true;
      },
    },
  ]);

  const domain   = normalizeDomain(rawInput);
  const existing = getDomains();

  if (existing.includes(domain)) {
    printWarn(`"${domain}" is already in the blocklist.`);
  } else {
    addDomain(domain);
    log('DOMAIN_ADDED', domain);
    printSuccess(`Added: ${domain}  (and www.${domain})`);
  }

  await pause();
}

async function handleRemove(): Promise<void> {
  const domains = getDomains();

  if (domains.length === 0) {
    printWarn('Blocklist is empty — nothing to remove.');
    await pause();
    return;
  }

  const { selected } = await inquirer.prompt<{ selected: string[] }>([
    {
      type:    'checkbox',
      name:    'selected',
      message: 'Select domains to remove (Space = toggle, Enter = confirm):',
      choices: domains.map((d) => ({ name: d, value: d })),
    },
  ]);

  if (selected.length === 0) {
    printInfo('Nothing removed.');
    await pause();
    return;
  }

  for (const d of selected) {
    removeDomain(d);
    log('DOMAIN_REMOVED', d);
  }

  printSuccess(
    `Removed ${selected.length} domain${selected.length !== 1 ? 's' : ''}: ` +
    selected.join(', '),
  );
  await pause();
}

async function handleList(): Promise<void> {
  console.clear();
  console.log(chalk.bold.cyan('\n  📋  Blocked Domains\n'));
  printDomainTable(getDomains());
  await pause();
}

async function handleImport(): Promise<void> {
  const defaultPath = path.join(os.homedir(), 'domains.txt');

  const { filePath } = await inquirer.prompt<{ filePath: string }>([
    {
      type:    'input',
      name:    'filePath',
      message: 'Path to .txt file (one domain per line):',
      default: defaultPath,
    },
  ]);

  const resolved = path.resolve(filePath);

  if (!fs.existsSync(resolved)) {
    printError(`File not found: ${resolved}`);
    await pause();
    return;
  }

  const lines             = fs.readFileSync(resolved, 'utf8').split('\n');
  const { valid, invalid } = validateBatch(lines);
  const existing          = getDomains();
  let added               = 0;

  for (const d of valid) {
    if (!existing.includes(d)) {
      addDomain(d);
      log('DOMAIN_ADDED', d);
      added++;
    }
  }

  printSuccess(
    `Import complete — added ${added} new domain${added !== 1 ? 's' : ''}.` +
    (invalid.length > 0 ? ` Skipped ${invalid.length} invalid.` : ''),
  );

  if (invalid.length > 0) {
    console.log(chalk.yellow(`  Invalid entries: ${invalid.slice(0, 5).join(', ')}` +
      (invalid.length > 5 ? ` … and ${invalid.length - 5} more` : '') + '\n'));
  }

  await pause();
}

async function handleExport(): Promise<void> {
  const domains = getDomains();

  if (domains.length === 0) {
    printWarn('Blocklist is empty — nothing to export.');
    await pause();
    return;
  }

  const defaultPath = path.join(os.homedir(), 'cybershield-domains.txt');
  const { filePath } = await inquirer.prompt<{ filePath: string }>([
    {
      type:    'input',
      name:    'filePath',
      message: 'Save file to:',
      default: defaultPath,
    },
  ]);

  const resolved = path.resolve(filePath);
  fs.writeFileSync(resolved, domains.join('\n') + '\n', 'utf8');
  printSuccess(`Exported ${domains.length} domain${domains.length !== 1 ? 's' : ''} → ${resolved}`);
  await pause();
}

async function handleCategory(): Promise<void> {
  const categories = getCategories();
  const catNames   = Object.keys(categories);

  const { cat } = await inquirer.prompt<{ cat: string }>([
    {
      type:    'list',
      name:    'cat',
      message: 'Select a category:',
      choices: [
        ...catNames.map((c) => ({
          name:  `${getCatIcon(c)}  ${c}  (${categories[c]!.length} domains)`,
          value: c,
        })),
        new inquirer.Separator(),
        { name: chalk.dim('← Back'), value: '__back__' },
      ],
    },
  ]);

  if (cat === '__back__') return;

  const catDomains = categories[cat] ?? [];
  const existing   = getDomains();

  console.clear();
  console.log(chalk.bold.cyan(`\n  ${getCatIcon(cat)}  ${cat}\n`));
  printDomainTable(catDomains);

  const { selected } = await inquirer.prompt<{ selected: string[] }>([
    {
      type:    'checkbox',
      name:    'selected',
      message: `Add from "${cat}" to your blocklist:`,
      choices: catDomains.map((d) => ({
        name:     existing.includes(d) ? chalk.dim(`${d}  (already added)`) : d,
        value:    d,
        disabled: existing.includes(d) ? 'added' : false,
      })),
    },
  ]);

  for (const d of selected) {
    addDomain(d);
    log('DOMAIN_ADDED', d);
  }

  if (selected.length > 0) {
    printSuccess(`Added ${selected.length} domain${selected.length !== 1 ? 's' : ''} from ${cat}`);
  } else {
    printInfo('No domains added.');
  }

  await pause();
}

// ── Utilities ─────────────────────────────────────────────────

function getCatIcon(cat: string): string {
  const icons: Record<string, string> = {
    'Social Media':  '📱',
    'Entertainment': '🎬',
    'Shopping':      '🛒',
    'News':          '📰',
    'Gaming':        '🎮',
  };
  return icons[cat] ?? '🏷';
}
