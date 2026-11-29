import { Command } from 'commander';
import chalk from 'chalk';
import { FlagsmithClient } from '../client';
import { formatProjectsTable, formatJson } from '../formatter';

export function createProjectsCommand(): Command {
  const projects = new Command('projects')
    .description('Manage projects');

  projects
    .command('list')
    .description('List all projects')
    .action(async () => {
      const parentOpts = projects.parent?.opts() || {};
      const apiUrl = parentOpts.apiUrl || process.env.FLAGSMITH_API_URL || 'http://localhost:8000/api/v1';
      const apiToken = parentOpts.token || process.env.FLAGSMITH_API_TOKEN || '';

      if (!apiToken) {
        console.error(chalk.red('Error: API token is required. Use --token or set FLAGSMITH_API_TOKEN.'));
        process.exit(1);
      }

      const client = new FlagsmithClient(apiUrl, apiToken);

      try {
        const projectsList = await client.getProjects();

        if (parentOpts.json) {
          console.log(formatJson(projectsList));
        } else {
          console.log(chalk.cyan('\n  Projects\n'));
          if (projectsList.length === 0) {
            console.log(chalk.yellow('  No projects found.'));
          } else {
            console.log(formatProjectsTable(projectsList));
          }
          console.log(chalk.dim(`\n  Total: ${projectsList.length} projects\n`));
        }
      } catch (error: any) {
        console.error(chalk.red(`Error fetching projects: ${error.message}`));
        if (error.response) {
          console.error(chalk.red(`Status: ${error.response.status}`));
        }
        process.exit(1);
      }
    });

  return projects;
}
