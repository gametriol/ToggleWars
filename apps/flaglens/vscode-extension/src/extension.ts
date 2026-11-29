import * as vscode from 'vscode';
import { FlagsmithClient } from './flagsmithClient';
import { FlagTreeProvider } from './providers/flagTreeProvider';
import { FlagHoverProvider } from './providers/flagHoverProvider';
import { registerRefreshFlags } from './commands/refreshFlags';
import { registerToggleFlag } from './commands/toggleFlag';
import { registerShowFlagDetail } from './commands/showFlagDetail';
import { FlagsmithConfig } from './types';

let client: FlagsmithClient;
let treeProvider: FlagTreeProvider;

function getConfig(): FlagsmithConfig {
  const config = vscode.workspace.getConfiguration('flaglens');
  return {
    apiUrl: config.get<string>('apiUrl', 'http://localhost:8000/api/v1'),
    apiToken: config.get<string>('apiToken', ''),
    environmentKey: config.get<string>('environmentKey', ''),
  };
}

export function activate(context: vscode.ExtensionContext): void {
  const config = getConfig();
  client = new FlagsmithClient(config);
  treeProvider = new FlagTreeProvider(client);

  // Register tree view in the sidebar
  const treeView = vscode.window.createTreeView('flaglensExplorer', {
    treeDataProvider: treeProvider,
    showCollapseAll: true,
  });
  context.subscriptions.push(treeView);

  // Register hover provider for all file types
  const hoverProvider = new FlagHoverProvider(client);
  const hoverDisposable = vscode.languages.registerHoverProvider(
    { scheme: 'file' },
    hoverProvider
  );
  context.subscriptions.push(hoverDisposable);

  // Register commands
  registerRefreshFlags(context, treeProvider);
  registerToggleFlag(context, client, treeProvider);
  registerShowFlagDetail(context, client);

  // Listen for configuration changes and update client
  context.subscriptions.push(
    vscode.workspace.onDidChangeConfiguration((e) => {
      if (e.affectsConfiguration('flaglens')) {
        const newConfig = getConfig();
        client.updateConfig(newConfig);
        treeProvider.refresh();
      }
    })
  );

  // Initial load of flags
  treeProvider.refresh();

  vscode.window.showInformationMessage('FlagLens activated — Feature flag inspector ready');
}

export function deactivate(): void {
  // Cleanup resources if needed
}
