import { Command } from 'commander';
import chalk from 'chalk';
import { FlagsmithClient } from '../client';
import { formatFlagsTable, formatJson } from '../formatter';
import { createToggleCommand } from './toggle';

export function createFlagsCommand(): Command {
  const flags = new Command('flags')
    .description('Manage feature flags');

  flags
    .command('list')
    .description('List all flags for an environment')
    .option('-e, --env <key>', 'Environment key (or set FLAGSMITH_ENVIRONMENT_KEY)')
    .action(async (options) => {
      const parentOpts = flags.parent?.opts() || {};
      const envKey = options.env || process.env.FLAGSMITH_ENVIRONMENT_KEY;

      if (!envKey) {
        console.error(chalk.red('Error: Environment key is required. Use --env or set FLAGSMITH_ENVIRONMENT_KEY.'));
        process.exit(1);
      }

      const apiUrl = parentOpts.apiUrl || process.env.FLAGSMITH_API_URL || 'http://localhost:8000/api/v1';
      const apiToken = parentOpts.token || process.env.FLAGSMITH_API_TOKEN || '';

      const client = new FlagsmithClient(apiUrl, apiToken);

      try {
        const flagsList = await client.getFlags(envKey);

        if (parentOpts.json) {
          console.log(formatJson(flagsList));
        } else {
          console.log(chalk.cyan(`\n  Flags for environment: ${envKey}\n`));
          if (flagsList.length === 0) {
            console.log(chalk.yellow('  No flags found.'));
          } else {
            console.log(formatFlagsTable(flagsList));
          }
          console.log(chalk.dim(`\n  Total: ${flagsList.length} flags\n`));
        }
      } catch (error: any) {
        console.error(chalk.red(`Error fetching flags: ${error.message}`));
        if (error.response) {
          console.error(chalk.red(`Status: ${error.response.status}`));
        }
        process.exit(1);
      }
    });

  flags
    .command('get <name>')
    .description('Get a specific flag by name')
    .option('-e, --env <key>', 'Environment key (or set FLAGSMITH_ENVIRONMENT_KEY)')
    .action(async (name: string, options) => {
      const parentOpts = flags.parent?.opts() || {};
      const envKey = options.env || process.env.FLAGSMITH_ENVIRONMENT_KEY;

      if (!envKey) {
        console.error(chalk.red('Error: Environment key is required. Use --env or set FLAGSMITH_ENVIRONMENT_KEY.'));
        process.exit(1);
      }

      const apiUrl = parentOpts.apiUrl || process.env.FLAGSMITH_API_URL || 'http://localhost:8000/api/v1';
      const apiToken = parentOpts.token || process.env.FLAGSMITH_API_TOKEN || '';

      const client = new FlagsmithClient(apiUrl, apiToken);

      try {
        const flagsList = await client.getFlags(envKey);
        const flag = flagsList.find(
          (f) => f.feature.name.toLowerCase() === name.toLowerCase()
        );

        if (!flag) {
          console.error(chalk.red(`Flag "${name}" not found.`));
          process.exit(1);
        }

        if (parentOpts.json) {
          console.log(formatJson(flag));
        } else {
          console.log(chalk.cyan(`\n  Flag: ${flag.feature.name}\n`));
          console.log(`  Status:  ${flag.enabled ? chalk.green('✓ Enabled') : chalk.red('✗ Disabled')}`);
          console.log(`  Value:   ${flag.feature_state_value !== null ? flag.feature_state_value : chalk.dim('(none)')}`);
          console.log(`  Type:    ${flag.feature.type || chalk.dim('standard')}`);
          console.log(`  ID:      ${flag.feature.id}`);
          console.log();
        }
      } catch (error: any) {
        console.error(chalk.red(`Error fetching flag: ${error.message}`));
        if (error.response) {
          console.error(chalk.red(`Status: ${error.response.status}`));
        }
        process.exit(1);
      }
    });

  flags.addCommand(createToggleCommand());

  return flags;
}
