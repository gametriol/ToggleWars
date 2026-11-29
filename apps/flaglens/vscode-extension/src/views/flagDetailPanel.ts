import * as vscode from 'vscode';
import { FeatureState } from '../types';

export class FlagDetailPanel {
  public static currentPanel: FlagDetailPanel | undefined;
  private static readonly viewType = 'flaglensDetail';
  private readonly panel: vscode.WebviewPanel;
  private disposables: vscode.Disposable[] = [];

  public static createOrShow(extensionUri: vscode.Uri, featureState: FeatureState): void {
    const column = vscode.window.activeTextEditor
      ? vscode.window.activeTextEditor.viewColumn
      : undefined;

    // If a panel already exists, reveal it and update content
    if (FlagDetailPanel.currentPanel) {
      FlagDetailPanel.currentPanel.panel.reveal(column);
      FlagDetailPanel.currentPanel.update(featureState);
      return;
    }

    // Create a new webview panel
    const panel = vscode.window.createWebviewPanel(
      FlagDetailPanel.viewType,
      `Flag: ${featureState.feature.name}`,
      column || vscode.ViewColumn.One,
      {
        enableScripts: true,
        retainContextWhenHidden: true,
      }
    );

    FlagDetailPanel.currentPanel = new FlagDetailPanel(panel, featureState);
  }

  private constructor(panel: vscode.WebviewPanel, featureState: FeatureState) {
    this.panel = panel;
    this.update(featureState);

    this.panel.onDidDispose(() => this.dispose(), null, this.disposables);
  }

  public update(featureState: FeatureState): void {
    this.panel.title = `Flag: ${featureState.feature.name}`;
    this.panel.webview.html = this.getHtmlContent(featureState);
  }

  public dispose(): void {
    FlagDetailPanel.currentPanel = undefined;
    this.panel.dispose();
    while (this.disposables.length) {
      const disposable = this.disposables.pop();
      if (disposable) {
        disposable.dispose();
      }
    }
  }

  private getHtmlContent(featureState: FeatureState): string {
    const enabled = featureState.enabled;
    const statusColor = enabled ? '#4caf50' : '#f44336';
    const statusText = enabled ? 'Enabled' : 'Disabled';
    const statusIcon = enabled ? '🟢' : '🔴';
    const createdDate = featureState.feature.created_date
      ? new Date(featureState.feature.created_date).toLocaleDateString('en-US', {
          year: 'numeric',
          month: 'long',
          day: 'numeric',
        })
      : 'N/A';

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Flag Details</title>
  <style>
    body {
      font-family: var(--vscode-font-family);
      color: var(--vscode-foreground);
      background-color: var(--vscode-editor-background);
      padding: 24px;
      line-height: 1.6;
      max-width: 720px;
    }
    .header {
      display: flex;
      align-items: center;
      gap: 12px;
      margin-bottom: 24px;
      padding-bottom: 16px;
      border-bottom: 1px solid var(--vscode-panel-border);
    }
    .header h1 {
      margin: 0;
      font-size: 22px;
      font-weight: 600;
    }
    .status-badge {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 4px 14px;
      border-radius: 12px;
      font-size: 13px;
      font-weight: 500;
      background-color: ${statusColor}22;
      color: ${statusColor};
      border: 1px solid ${statusColor}44;
    }
    .detail-grid {
      display: grid;
      grid-template-columns: 160px 1fr;
      gap: 12px 20px;
      margin-top: 16px;
    }
    .detail-label {
      font-weight: 600;
      color: var(--vscode-descriptionForeground);
      font-size: 13px;
    }
    .detail-value {
      font-size: 13px;
      word-break: break-word;
    }
    .section-title {
      font-size: 16px;
      font-weight: 600;
      margin-top: 28px;
      margin-bottom: 8px;
      color: var(--vscode-foreground);
    }
    .value-box {
      background: var(--vscode-textBlockQuote-background);
      padding: 10px 14px;
      border-radius: 4px;
      font-family: var(--vscode-editor-font-family);
      font-size: 13px;
      border-left: 3px solid var(--vscode-textBlockQuote-border);
      white-space: pre-wrap;
      word-break: break-all;
    }
    .id-mono {
      font-family: var(--vscode-editor-font-family);
      opacity: 0.8;
    }
  </style>
</head>
<body>
  <div class="header">
    <h1>🚩 ${escapeHtml(featureState.feature.name)}</h1>
    <span class="status-badge">${statusIcon} ${statusText}</span>
  </div>

  <div class="detail-grid">
    <span class="detail-label">Feature ID</span>
    <span class="detail-value id-mono">${featureState.feature.id}</span>

    <span class="detail-label">State ID</span>
    <span class="detail-value id-mono">${featureState.id}</span>

    <span class="detail-label">Type</span>
    <span class="detail-value">${escapeHtml(featureState.feature.type || 'Standard')}</span>

    <span class="detail-label">Default Enabled</span>
    <span class="detail-value">${featureState.feature.default_enabled ? 'Yes' : 'No'}</span>

    <span class="detail-label">Created</span>
    <span class="detail-value">${createdDate}</span>

    <span class="detail-label">Description</span>
    <span class="detail-value">${escapeHtml(featureState.feature.description || 'No description provided')}</span>
  </div>

  <div class="section-title">Current Value</div>
  <div class="value-box">${escapeHtml(String(featureState.feature_state_value ?? 'null'))}</div>

  <div class="section-title">Initial Value</div>
  <div class="value-box">${escapeHtml(featureState.feature.initial_value || 'No initial value')}</div>
</body>
</html>`;
  }
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
