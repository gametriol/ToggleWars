import * as vscode from 'vscode';
import { FlagsmithClient } from '../flagsmithClient';
import { FeatureState } from '../types';

export class FlagHoverProvider implements vscode.HoverProvider {
  private cachedFlags: FeatureState[] = [];
  private lastFetchTime = 0;
  private readonly cacheTtlMs = 30_000; // 30-second cache

  constructor(private client: FlagsmithClient) {}

  async provideHover(
    document: vscode.TextDocument,
    position: vscode.Position,
    _token: vscode.CancellationToken
  ): Promise<vscode.Hover | null> {
    const wordRange = document.getWordRangeAtPosition(position, /[\w.:-]+/);
    if (!wordRange) {
      return null;
    }

    const word = document.getText(wordRange);
    if (!word || word.length < 2) {
      return null;
    }

    // Refresh cache if stale
    if (Date.now() - this.lastFetchTime > this.cacheTtlMs) {
      try {
        this.cachedFlags = await this.client.getFlags();
        this.lastFetchTime = Date.now();
      } catch {
        // Silently fail – don't interrupt the user's editing
        return null;
      }
    }

    // Find a flag whose name matches the hovered word (case-insensitive,
    // also matching underscored / hyphenated variants)
    const normalised = word.toLowerCase().replace(/[-.:]/g, '_');
    const match = this.cachedFlags.find(
      (f) => f.feature.name.toLowerCase().replace(/-/g, '_') === normalised
    );

    if (!match) {
      return null;
    }

    const enabled = match.enabled;
    const statusIcon = enabled ? '🟢' : '🔴';
    const statusText = enabled ? 'Enabled' : 'Disabled';
    const value = String(match.feature_state_value ?? 'null');

    const md = new vscode.MarkdownString();
    md.isTrusted = true;
    md.supportThemeIcons = true;

    md.appendMarkdown(`### 🚩 FlagLens: **${match.feature.name}**\n\n`);
    md.appendMarkdown(`| Property | Value |\n|---|---|\n`);
    md.appendMarkdown(`| Status | ${statusIcon} ${statusText} |\n`);
    md.appendMarkdown(`| Value | \`${value}\` |\n`);
    md.appendMarkdown(`| Type | ${match.feature.type || 'Standard'} |\n`);
    md.appendMarkdown(`| Feature ID | ${match.feature.id} |\n`);
    md.appendMarkdown(`| State ID | ${match.id} |\n\n`);
    md.appendMarkdown(
      `[Toggle Flag](command:flaglens.toggleFlag) · ` +
      `[View Details](command:flaglens.showFlagDetail)`
    );

    return new vscode.Hover(md, wordRange);
  }
}
