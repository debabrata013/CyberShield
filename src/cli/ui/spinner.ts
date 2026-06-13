/**
 * spinner.ts — Ora spinner wrapper & shared pause helper
 */

import ora from 'ora';
import inquirer from 'inquirer';
import chalk from 'chalk';

/**
 * Wraps an async operation with an Ora spinner.
 * Shows a spinning indicator while the work is in progress.
 *
 * @param label         — Text shown while running
 * @param fn            — Async work to execute
 * @param successLabel  — Text shown on success (defaults to label)
 */
export async function withSpinner<T>(
  label: string,
  fn: () => Promise<T>,
  successLabel?: string,
): Promise<T> {
  const spinner = ora({ text: chalk.cyan(label), color: 'cyan' }).start();
  try {
    const result = await fn();
    spinner.succeed(chalk.green(successLabel ?? label));
    return result;
  } catch (err) {
    spinner.fail(
      chalk.red(`Failed: ${err instanceof Error ? err.message : String(err)}`),
    );
    throw err;
  }
}

/**
 * Displays a "Press Enter to continue..." prompt and waits.
 * Used at the end of menu actions to let the user read output before
 * the screen clears.
 */
export async function pause(): Promise<void> {
  await inquirer.prompt([
    {
      type:    'input',
      name:    '_',
      message: chalk.dim('Press Enter to continue...'),
    },
  ]);
}
