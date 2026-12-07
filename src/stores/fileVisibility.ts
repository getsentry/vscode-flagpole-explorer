import * as vscode from 'vscode';

const SECTION = 'flagpole-explorer';
const SETTING = 'showHiddenFolders';

/** True when a folder in `relativePath` (not the file itself) starts with a dot. */
export function isInHiddenFolder(relativePath: string): boolean {
  return relativePath.split('/').slice(0, -1).some(segment => segment.startsWith('.'));
}

export type Visibility = {
  isVisible(uri: vscode.Uri): boolean;
  onDidChange: vscode.Event<void>;
};

/**
 * Decides which flag files the tree views show. Worktrees usually live in
 * hidden folders such as `.claude/worktrees` and repeat every flag, so they
 * are left out unless the setting asks for them. Files stay in the
 * OutlineStore either way, so toggling needs no rescan.
 */
export default class FileVisibility implements Visibility {
  private didChange = new vscode.EventEmitter<void>();
  public onDidChange = this.didChange.event;

  public register(): vscode.Disposable[] {
    return [
      this.didChange,
      vscode.workspace.onDidChangeConfiguration(event => {
        if (event.affectsConfiguration(`${SECTION}.${SETTING}`)) {
          this.didChange.fire();
        }
      }),
      vscode.commands.registerCommand('flagpole-explorer.showHiddenFolders', () => this.setShowHidden(true)),
      vscode.commands.registerCommand('flagpole-explorer.hideHiddenFolders', () => this.setShowHidden(false)),
    ];
  }

  public isVisible(uri: vscode.Uri): boolean {
    if (vscode.workspace.getConfiguration(SECTION).get<boolean>(SETTING, false)) {
      return true;
    }
    // Relative to the workspace folder, so a worktree opened as the workspace
    // itself still shows.
    const folder = vscode.workspace.getWorkspaceFolder(uri);
    if (!folder) {
      return true;
    }
    const relativePath = uri.path.slice(folder.uri.path.replace(/\/$/, '').length + 1);
    return !isInHiddenFolder(relativePath);
  }

  private setShowHidden(value: boolean): Thenable<void> {
    // Global, so toggling never writes a .vscode/settings.json into the repo.
    return vscode.workspace.getConfiguration(SECTION).update(SETTING, value, vscode.ConfigurationTarget.Global);
  }
}
