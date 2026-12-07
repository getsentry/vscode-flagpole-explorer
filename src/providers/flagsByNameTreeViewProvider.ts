import * as vscode from 'vscode';
import OutlineStore from '../stores/outlineStore';
import { Visibility } from '../stores/fileVisibility';
import { LogicalFeature } from '../transform/transformers';
import { AllFlagsSnapshot, byName } from './allFlagsSnapshot';

/**
 * A flat, A–Z list of the flags in every file. `include` narrows it, e.g. to
 * flags with problems.
 */
export default class FlagsByNameTreeViewProvider implements vscode.TreeDataProvider<LogicalFeature> {
  private didChangeTreeData = new vscode.EventEmitter<void>();
  public onDidChangeTreeData = this.didChangeTreeData.event;
  private snapshot?: Promise<AllFlagsSnapshot>;

  constructor(
    private outlineStore: OutlineStore,
    private visibility: Visibility,
    private include: (feature: LogicalFeature) => boolean = () => true,
  ) {
    const refresh = () => {
      this.snapshot = undefined;
      this.didChangeTreeData.fire();
    };
    this.outlineStore.event(refresh);
    this.visibility.onDidChange(refresh);
  }

  private getSnapshot(): Promise<AllFlagsSnapshot> {
    return this.snapshot ??= AllFlagsSnapshot.load(this.outlineStore, this.visibility);
  }

  public async getTreeItem(feature: LogicalFeature): Promise<vscode.TreeItem> {
    return (await this.getSnapshot()).featureTreeItem(feature);
  }

  public async getChildren(element?: LogicalFeature): Promise<LogicalFeature[]> {
    if (element) {
      return [];
    }
    const snapshot = await this.getSnapshot();
    return snapshot.features.filter(this.include).toSorted(byName);
  }

  getParent(): undefined {
    return undefined;
  }
}
