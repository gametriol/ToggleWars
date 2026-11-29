import * as vscode from 'vscode';
import { FlagsmithClient } from '../flagsmithClient';
import { FlagTreeProvider, FlagItem } from '../providers/flagTreeProvider';

export function registerToggleFlag(
  context: vscode.ExtensionContext,
  client: FlagsmithClient,
  treeProvider: FlagTreeProvider
): void {
  const disposable = vscode.commands.registerCommand(
    'flaglens.toggleFlag',
    async (item?: FlagItem) => {
      try {
        let featureStateId: number;
        let currentlyEnabled: boolean;
        let flagName: string;

        if (item && item.flag) {
          // Invoked from tree-view context menu or inline action
          featureStateId = item.flag.id;
          currentlyEnabled = item.flag.enabled;
          flagName = item.flag.feature.name;
        } else {
          // Invoked from command palette – show a quick pick
          const flags = treeProvider.getFlags();
          if (!flags || flags.length === 0) {
            vscode.window.showWarningMessage('FlagLens: No flags loaded. Refresh first.');
            return;
          }

          const picks = flags.map((f) => ({
            label: `${f.enabled ? '$(circle-filled)' : '$(circle-outline)'} ${f.feature.name}`,
            description: f.enabled ? 'Enabled → will disable' : 'Disabled → will enable',
            flag: f,
          }));

          const selected = await vscode.window.showQuickPick(picks, {
            placeHolder: 'Select a flag to toggle',
            title: 'FlagLens: Toggle Flag',
          });

          if (!selected) {
            return;
          }

          featureStateId = selected.flag.id;
          currentlyEnabled = selected.flag.enabled;
          flagName = selected.flag.feature.name;
        }

        const newState = !currentlyEnabled;
        await vscode.window.withProgress(
          {
            location: vscode.ProgressLocation.Notification,
            title: `FlagLens: Toggling "${flagName}" ${newState ? 'ON' : 'OFF'}…`,
            cancellable: false,
          },
          async () => {
            await client.toggleFlag(featureStateId, newState);
          }
        );

        vscode.window.showInformationMessage(
          `FlagLens: "${flagName}" is now ${newState ? 'enabled' : 'disabled'}`
        );

        treeProvider.refresh();
      } catch (err) {
        vscode.window.showErrorMessage(`FlagLens: Failed to toggle flag - ${err}`);
      }
    }
  );
  context.subscriptions.push(disposable);
}
