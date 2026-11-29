import { Command } from 'commander';
import chalk from 'chalk';
import { FlagsmithClient } from '../client';
import { formatEnvironmentsTable, formatJson } from '../formatter';

export function createEnvironmentsCommand(): Command {
  const envs = new Command('envs')
    .description('Manage environments');

  envs
    .command('list')
    .description('List all environments')
    .action(async () => {
      const parentOpts = envs.parent?.opts() || {};
      const apiUrl = parentOpts.apiUrl || process.env.FLAGSMITH_API_URL || 'http://localhost:8000/api/v1';
      const apiToken = parentOpts.token || process.env.FLAGSMITH_API_TOKEN || '';

      if (!apiToken) {
        console.error(chalk.red('Error: API token is required. Use --token or set FLAGSMITH_API_TOKEN.'));
        process.exit(1);
      }

      const client = new FlagsmithClient(apiUrl, apiToken);

      try {
        const environments = await client.getEnvironments();

        if (parentOpts.json) {
          console.log(formatJson(environments));
        } else {
          console.log(chalk.cyan('\n  Environments\n'));
          if (environments.length === 0) {
            console.log(chalk.yellow('  No environments found.'));
          } else {
            console.log(formatEnvironmentsTable(environments));
          }
          console.log(chalk.dim(`\n  Total: ${environments.length} environments\n`));
        }
      } catch (error: any) {
        console.error(chalk.red(`Error fetching environments: ${error.message}`));
        if (error.response) {
          console.error(chalk.red(`Status: ${error.response.status}`));
        }
        process.exit(1);
      }
    });

  return envs;
}
