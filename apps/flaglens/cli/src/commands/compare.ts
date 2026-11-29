import { Command } from 'commander';
import chalk from 'chalk';
import { FlagsmithClient } from '../client';
import { formatComparisonTable, formatJson } from '../formatter';

export function createCompareCommand(): Command {
  const compare = new Command('compare')
    .description('Compare flags between two environments')
    .argument('<env1>', 'First environment key')
    .argument('<env2>', 'Second environment key')
    .action(async (env1: string, env2: string) => {
      const parentOpts = compare.parent?.opts() || {};
      const apiUrl = parentOpts.apiUrl || process.env.FLAGSMITH_API_URL || 'http://localhost:8000/api/v1';
      const apiToken = parentOpts.token || process.env.FLAGSMITH_API_TOKEN || '';

      const client = new FlagsmithClient(apiUrl, apiToken);

      try {
        console.log(chalk.cyan('\n  Fetching flags from both environments...\n'));

        const [flags1, flags2] = await Promise.all([
          client.getFlags(env1),
          client.getFlags(env2),
        ]);

        if (parentOpts.json) {
          console.log(formatJson({
            env1: { key: env1, flags: flags1 },
            env2: { key: env2, flags: flags2 },
          }));
        } else {
          console.log(chalk.cyan(`  Comparing: ${env1} vs ${env2}\n`));
          console.log(formatComparisonTable(flags1, flags2, env1, env2));

          // Show summary of differences
          const env1Map = new Map(flags1.map((f) => [f.feature.name, f]));
          const env2Map = new Map(flags2.map((f) => [f.feature.name, f]));

          let diffs = 0;
          const allNames = new Set([...env1Map.keys(), ...env2Map.keys()]);

          for (const name of allNames) {
            const f1 = env1Map.get(name);
            const f2 = env2Map.get(name);

            if (!f1 || !f2 || f1.enabled !== f2.enabled || f1.feature_state_value !== f2.feature_state_value) {
              diffs++;
            }
          }

          if (diffs > 0) {
            console.log(chalk.yellow(`\n  ${diffs} difference(s) found between environments.\n`));
          } else {
            console.log(chalk.green('\n  Environments are in sync! No differences found.\n'));
          }
        }
      } catch (error: any) {
        console.error(chalk.red(`Error comparing environments: ${error.message}`));
        if (error.response) {
          console.error(chalk.red(`Status: ${error.response.status}`));
        }
        process.exit(1);
      }
    });

  return compare;
}
