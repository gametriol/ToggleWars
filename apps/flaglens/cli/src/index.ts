import path from 'path';
import dotenv from 'dotenv';
import { Command } from 'commander';
import { createFlagsCommand } from './commands/flags';
import { createEnvironmentsCommand } from './commands/environments';
import { createProjectsCommand } from './commands/projects';
import { createToggleCommand } from './commands/toggle';
import { createCompareCommand } from './commands/compare';
import { createHealthCommand } from './commands/health';

// Load .env from the project root (two levels up from cli/src/)
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

// Also try loading from current working directory
dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const program = new Command();

program
  .name('flaglens')
  .description('CLI tool for managing Flagsmith feature flags')
  .version('0.1.0')
  .option('--api-url <url>', 'Flagsmith API URL (or set FLAGSMITH_API_URL)', '')
  .option('--token <token>', 'Flagsmith API token (or set FLAGSMITH_API_TOKEN)', '')
  .option('--json', 'Output results as JSON', false);

// Register all subcommands
program.addCommand(createFlagsCommand());
program.addCommand(createEnvironmentsCommand());
program.addCommand(createProjectsCommand());
program.addCommand(createToggleCommand());
program.addCommand(createCompareCommand());
program.addCommand(createHealthCommand());

program.parse(process.argv);
