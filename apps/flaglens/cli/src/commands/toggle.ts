import { Command } from 'commander';
import chalk from 'chalk';
import { FlagsmithClient } from '../client';
import { formatJson } from '../formatter';

export function createToggleCommand(): Command {
  const toggle = new Command('toggle')
    .description('Toggle a feature flag on or off')
    .argument('<name>', 'Name of the flag to toggle')
    .option('-e, --env <key>', 'Environment key (or set FLAGSMITH_ENVIRONMENT_KEY)')
    .action(async (name: string, options) => {
      const parentOpts = toggle.parent?.opts() || {};
      const envKey = options.env || process.env.FLAGSMITH_ENVIRONMENT_KEY;

      if (!envKey) {
        console.error(chalk.red('Error: Environment key is required. Use --env or set FLAGSMITH_ENVIRONMENT_KEY.'));
        process.exit(1);
      }

      const apiUrl = parentOpts.apiUrl || process.env.FLAGSMITH_API_URL || 'http://localhost:8000/api/v1';
      const apiToken = parentOpts.token || process.env.FLAGSMITH_API_TOKEN || '';

      if (!apiToken) {
        console.error(chalk.red('Error: API token is required. Use --token or set FLAGSMITH_API_TOKEN.'));
        process.exit(1);
      }

      const client = new FlagsmithClient(apiUrl, apiToken);

      try {
        // Use /flags/ endpoint which always includes both featureStateId (flag.id) and feature.name
        const flags = await client.getFlags(envKey);
        const flag = flags.find(
          (f) => f.feature.name.toLowerCase() === name.toLowerCase()
        );

        if (!flag) {
          console.error(chalk.red(`Flag "${name}" not found in environment.`));
          process.exit(1);
        }

        const newState = !flag.enabled;
        const updated = await client.toggleFlag(envKey, flag.id, newState);

        if (parentOpts.json) {
          console.log(formatJson(updated));
        } else {
          const statusText = newState
            ? chalk.green('✓ Enabled')
            : chalk.red('✗ Disabled');

          console.log(chalk.cyan(`\n  Flag toggled: ${flag.feature.name}\n`));
          console.log(`  Previous: ${flag.enabled ? chalk.green('Enabled') : chalk.red('Disabled')}`);
          console.log(`  Current:  ${statusText}`);
          console.log();
        }
      } catch (error: any) {
        console.error(chalk.red(`Error toggling flag: ${error.message}`));
        if (error.response) {
          console.error(chalk.red(`Status: ${error.response.status}`));
        }
        process.exit(1);
      }
    });

  return toggle;
}
