import * as vscode from 'vscode';
import { FlagTreeProvider } from '../providers/flagTreeProvider';

export function registerRefreshFlags(
  context: vscode.ExtensionContext,
  treeProvider: FlagTreeProvider
): void {
  const disposable = vscode.commands.registerCommand('flaglens.refreshFlags', () => {
    treeProvider.refresh();
    vscode.window.showInformationMessage('FlagLens: Flags refreshed');
  });
  context.subscriptions.push(disposable);
}
