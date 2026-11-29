import chalk from 'chalk';
import Table from 'cli-table3';
import { Flag, Environment, Project } from './types';

/**
 * Format flags into a colored table.
 */
export function formatFlagsTable(flags: Flag[]): string {
  const table = new Table({
    head: [
      chalk.cyan('Name'),
      chalk.cyan('Status'),
      chalk.cyan('Value'),
      chalk.cyan('Type'),
    ],
    style: {
      head: [],
      border: [],
    },
  });

  for (const flag of flags) {
    const status = flag.enabled
      ? chalk.green('✓ Enabled')
      : chalk.red('✗ Disabled');

    const value = flag.feature_state_value !== null
      ? String(flag.feature_state_value)
      : chalk.dim('(none)');

    const type = flag.feature?.type || chalk.dim('standard');

    table.push([flag.feature.name, status, value, type]);
  }

  return table.toString();
}

/**
 * Format environments into a table.
 */
export function formatEnvironmentsTable(envs: Environment[]): string {
  const table = new Table({
    head: [
      chalk.cyan('Name'),
      chalk.cyan('API Key'),
    ],
    style: {
      head: [],
      border: [],
    },
  });

  for (const env of envs) {
    table.push([env.name, env.api_key]);
  }

  return table.toString();
}

/**
 * Format projects into a table.
 */
export function formatProjectsTable(projects: Project[]): string {
  const table = new Table({
    head: [
      chalk.cyan('Name'),
      chalk.cyan('ID'),
    ],
    style: {
      head: [],
      border: [],
    },
  });

  for (const project of projects) {
    table.push([project.name, String(project.id)]);
  }

  return table.toString();
}

/**
 * Format a comparison table between two environments' flags.
 */
export function formatComparisonTable(
  env1Flags: Flag[],
  env2Flags: Flag[],
  env1Name: string,
  env2Name: string
): string {
  const table = new Table({
    head: [
      chalk.cyan('Flag Name'),
      chalk.cyan(`${env1Name} Status`),
      chalk.cyan(`${env1Name} Value`),
      chalk.cyan(`${env2Name} Status`),
      chalk.cyan(`${env2Name} Value`),
    ],
    style: {
      head: [],
      border: [],
    },
  });

  // Build lookup maps by feature name
  const env1Map = new Map<string, Flag>();
  const env2Map = new Map<string, Flag>();

  for (const flag of env1Flags) {
    env1Map.set(flag.feature.name, flag);
  }
  for (const flag of env2Flags) {
    env2Map.set(flag.feature.name, flag);
  }

  // Collect all unique flag names
  const allNames = new Set<string>([
    ...env1Map.keys(),
    ...env2Map.keys(),
  ]);

  for (const name of Array.from(allNames).sort()) {
    const f1 = env1Map.get(name);
    const f2 = env2Map.get(name);

    const status1 = f1
      ? f1.enabled
        ? chalk.green('✓ Enabled')
        : chalk.red('✗ Disabled')
      : chalk.yellow('N/A');

    const value1 = f1
      ? f1.feature_state_value !== null
        ? String(f1.feature_state_value)
        : chalk.dim('(none)')
      : chalk.yellow('—');

    const status2 = f2
      ? f2.enabled
        ? chalk.green('✓ Enabled')
        : chalk.red('✗ Disabled')
      : chalk.yellow('N/A');

    const value2 = f2
      ? f2.feature_state_value !== null
        ? String(f2.feature_state_value)
        : chalk.dim('(none)')
      : chalk.yellow('—');

    table.push([name, status1, value1, status2, value2]);
  }

  return table.toString();
}

/**
 * Format data as indented JSON.
 */
export function formatJson(data: unknown): string {
  return JSON.stringify(data, null, 2);
}
