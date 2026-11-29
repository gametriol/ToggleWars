import * as vscode from 'vscode';
import { FlagsmithClient } from '../flagsmithClient';
import { FlagDetailPanel } from '../views/flagDetailPanel';
import { FlagItem } from '../providers/flagTreeProvider';

export function registerShowFlagDetail(
  context: vscode.ExtensionContext,
  client: FlagsmithClient
): void {
  const disposable = vscode.commands.registerCommand(
    'flaglens.showFlagDetail',
    async (item?: FlagItem) => {
      try {
        if (item && item.flag) {
          // Invoked from tree-view item click or context menu
          const detail = await client.getFlagDetail(item.flag.id);
          FlagDetailPanel.createOrShow(context.extensionUri, detail);
          return;
        }

        // Invoked from command palette – let the user pick a flag
        const flags = await client.getFlags();
        if (!flags || flags.length === 0) {
          vscode.window.showWarningMessage('FlagLens: No flags available.');
          return;
        }

        const picks = flags.map((f) => ({
          label: `${f.enabled ? '$(circle-filled)' : '$(circle-outline)'} ${f.feature.name}`,
          description: f.enabled ? 'Enabled' : 'Disabled',
          flag: f,
        }));

        const selected = await vscode.window.showQuickPick(picks, {
          placeHolder: 'Select a flag to view details',
          title: 'FlagLens: Flag Details',
        });

        if (!selected) {
          return;
        }

        const detail = await client.getFlagDetail(selected.flag.id);
        FlagDetailPanel.createOrShow(context.extensionUri, detail);
      } catch (err) {
        vscode.window.showErrorMessage(`FlagLens: Failed to show flag detail - ${err}`);
      }
    }
  );
  context.subscriptions.push(disposable);
}
