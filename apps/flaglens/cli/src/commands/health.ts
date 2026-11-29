import { Command } from 'commander';
import chalk from 'chalk';
import { FlagsmithClient } from '../client';
import { formatJson } from '../formatter';

export function createHealthCommand(): Command {
  const health = new Command('health')
    .description('Check API connectivity')
    .action(async () => {
      const parentOpts = health.parent?.opts() || {};
      const apiUrl = parentOpts.apiUrl || process.env.FLAGSMITH_API_URL || 'http://localhost:8000/api/v1';
      const apiToken = parentOpts.token || process.env.FLAGSMITH_API_TOKEN || '';

      if (!apiToken) {
        console.error(chalk.red('Error: API token is required. Use --token or set FLAGSMITH_API_TOKEN.'));
        process.exit(1);
      }

      const client = new FlagsmithClient(apiUrl, apiToken);

      try {
        console.log(chalk.cyan('\n  Checking API connectivity...\n'));

        const startTime = Date.now();
        const orgs = await client.healthCheck();
        const duration = Date.now() - startTime;

        if (parentOpts.json) {
          console.log(formatJson({
            status: 'healthy',
            responseTimeMs: duration,
            apiUrl,
            organisations: orgs,
          }));
        } else {
          console.log(chalk.green('  ✓ API is reachable'));
          console.log(`  URL:           ${apiUrl}`);
          console.log(`  Response time: ${duration}ms`);
          console.log(`  Organisations: ${orgs.length}`);

          if (orgs.length > 0) {
            for (const org of orgs) {
              console.log(`    - ${org.name} (ID: ${org.id})`);
            }
          }

          console.log();
        }
      } catch (error: any) {
        if (parentOpts.json) {
          console.log(formatJson({
            status: 'unhealthy',
            error: error.message,
            apiUrl,
          }));
        } else {
          console.error(chalk.red('  ✗ API is unreachable'));
          console.error(`  URL:   ${apiUrl}`);
          console.error(`  Error: ${error.message}`);
          if (error.response) {
            console.error(`  Status: ${error.response.status}`);
          }
          console.log();
        }
        process.exit(1);
      }
    });

  return health;
}
