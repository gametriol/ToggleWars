import * as vscode from 'vscode';
import { FlagsmithClient } from '../flagsmithClient';
import { FeatureState } from '../types';

export class FlagTreeProvider implements vscode.TreeDataProvider<FlagItem> {
  private _onDidChangeTreeData = new vscode.EventEmitter<FlagItem | undefined | null | void>();
  readonly onDidChangeTreeData = this._onDidChangeTreeData.event;
  private flags: FeatureState[] = [];

  constructor(private client: FlagsmithClient) {}

  refresh(): void {
    this._onDidChangeTreeData.fire();
  }

  async getChildren(element?: FlagItem): Promise<FlagItem[]> {
    if (!element) {
      try {
        this.flags = await this.client.getFlags();
        // Sort: enabled flags first, then alphabetically by name
        const sorted = [...this.flags].sort((a, b) => {
          if (a.enabled !== b.enabled) {
            return a.enabled ? -1 : 1;
          }
          return a.feature.name.localeCompare(b.feature.name);
        });
        return sorted.map(flag => new FlagItem(flag));
      } catch (err) {
        vscode.window.showErrorMessage(`FlagLens: Failed to load flags - ${err}`);
        return [];
      }
    }
    return [];
  }

  getTreeItem(element: FlagItem): vscode.TreeItem {
    return element;
  }

  getFlags(): FeatureState[] {
    return this.flags;
  }
}

export class FlagItem extends vscode.TreeItem {
  constructor(public readonly flag: FeatureState) {
    super(flag.feature.name, vscode.TreeItemCollapsibleState.None);

    const enabled = flag.enabled;
    this.description = enabled ? 'Enabled' : 'Disabled';
    this.tooltip = new vscode.MarkdownString(
      `**${flag.feature.name}**\n\n` +
      `Status: ${enabled ? '🟢 Enabled' : '🔴 Disabled'}\n\n` +
      `Value: \`${String(flag.feature_state_value ?? 'null')}\`\n\n` +
      `Type: ${flag.feature.type || 'Standard'}`
    );

    this.iconPath = new vscode.ThemeIcon(
      enabled ? 'circle-filled' : 'circle-outline',
      new vscode.ThemeColor(enabled ? 'charts.green' : 'charts.red')
    );

    this.contextValue = enabled ? 'flagEnabled' : 'flagDisabled';

    // Clicking a flag item opens the detail panel
    this.command = {
      command: 'flaglens.showFlagDetail',
      title: 'Show Flag Details',
      arguments: [this],
    };
  }
}
