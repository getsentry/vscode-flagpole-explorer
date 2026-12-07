import * as vscode from 'vscode';
import OutlineStore from '../stores/outlineStore';
import { Visibility } from '../stores/fileVisibility';
import { ValueTreeItem } from '../treeview/treeViewItems';
import { getRolloutStateIconPath } from '../utils/getRolloutStateIconPath';
import { LogicalFeature } from '../transform/transformers';
import { RolloutState } from '../types';
import { AllFlagsSnapshot, byName } from './allFlagsSnapshot';

/** One value (an owner, a rollout state, ...) and its flags from every file. */
class FeatureGroup {
  public children: LogicalFeature[] = [];
  constructor(public readonly value: string) {}
}

export type CategoryTreeViewElement = FeatureGroup | LogicalFeature;

type Model = {
  snapshot: AllFlagsSnapshot;
  groups: Map<string, FeatureGroup>;
};

abstract class FlagsByCategoryTreeProvider implements vscode.TreeDataProvider<CategoryTreeViewElement> {
  private didChangeTreeData = new vscode.EventEmitter<void>();
  public onDidChangeTreeData = this.didChangeTreeData.event;
  private model?: Promise<Model>;

  constructor(
    private outlineStore: OutlineStore,
    private visibility: Visibility,
    private valueMapName: 'allOwners' | 'allRollouts' | 'allEnabled' | 'allCreatedAt',
    private elementFieldName: 'owner' | 'rolloutState' | 'enabled' | 'created_at',
  ) {
    const refresh = () => {
      this.model = undefined;
      this.didChangeTreeData.fire();
    };
    this.outlineStore.event(refresh);
    this.visibility.onDidChange(refresh);
  }

  private getModel(): Promise<Model> {
    return this.model ??= this.buildModel();
  }

  private async buildModel(): Promise<Model> {
    const snapshot = await AllFlagsSnapshot.load(this.outlineStore, this.visibility);
    const groups = new Map<string, FeatureGroup>();
    for (const outline of snapshot.outlines) {
      for (const value of Object.values(outline.map?.[this.valueMapName] ?? {})) {
        const group = groups.get(value.value) ?? new FeatureGroup(value.value);
        group.children.push(...value.children);
        groups.set(value.value, group);
      }
    }
    return {snapshot, groups};
  }

  public async getTreeItem(element: CategoryTreeViewElement): Promise<vscode.TreeItem> {
    if (element instanceof FeatureGroup) {
      return this.getValueTreeItem(element);
    }
    return (await this.getModel()).snapshot.featureTreeItem(element);
  }

  protected abstract getValueTreeItem(element: FeatureGroup): vscode.TreeItem;

  public async getChildren(element?: CategoryTreeViewElement): Promise<CategoryTreeViewElement[]> {
    if (!element) {
      const {groups} = await this.getModel();
      return Array.from(groups.values()).toSorted((a, b) => a.value.localeCompare(b.value));
    } else if (element instanceof FeatureGroup) {
      return element.children.toSorted(byName);
    } else {
      return [];
    }
  }

  async getParent(element: CategoryTreeViewElement): Promise<undefined | CategoryTreeViewElement> {
    if (element instanceof FeatureGroup) {
      return undefined;
    }
    const {groups} = await this.getModel();
    return groups.get(String(element[this.elementFieldName]));
  }
}

export class FlagsByCreatedAtTreeViewProvider extends FlagsByCategoryTreeProvider {
  constructor(outlineStore: OutlineStore, visibility: Visibility) {
    super(outlineStore, visibility, 'allCreatedAt', 'created_at');
  }

  protected getValueTreeItem(element: FeatureGroup) {
    const treeItem = new vscode.TreeItem(element.value, vscode.TreeItemCollapsibleState.Collapsed);
    treeItem.description = String(Object.keys(element.children).length);
    treeItem.iconPath = new vscode.ThemeIcon('calendar', new vscode.ThemeColor('icon.foreground')); 
    return treeItem;
  } 
}

export class FlagsByEnabledTreeViewProvider extends FlagsByCategoryTreeProvider {
  constructor(outlineStore: OutlineStore, visibility: Visibility) {
    super(outlineStore, visibility, 'allEnabled', 'enabled');
  }

  protected getValueTreeItem(element: FeatureGroup) {
    const treeItem = new vscode.TreeItem(element.value, vscode.TreeItemCollapsibleState.Collapsed);
    treeItem.description = String(Object.keys(element.children).length);
    if (element.value === 'true') {
      treeItem.iconPath = new vscode.ThemeIcon('check', new vscode.ThemeColor('terminal.ansiBrightGreen'));
    } else {
      treeItem.iconPath = new vscode.ThemeIcon('close', new vscode.ThemeColor('terminal.ansiRed'));
    }
    return treeItem;
  } 
}

export class FlagsByOwnerTreeViewProvider extends FlagsByCategoryTreeProvider {
  constructor(outlineStore: OutlineStore, visibility: Visibility) {
    super(outlineStore, visibility, 'allOwners', 'owner');
  }

  protected getValueTreeItem(element: FeatureGroup) {
    const treeItem = new vscode.TreeItem(element.value, vscode.TreeItemCollapsibleState.Collapsed);
    treeItem.description = String(Object.keys(element.children).length);
    if (element.value === 'unknown') {
      treeItem.iconPath = new vscode.ThemeIcon('question', new vscode.ThemeColor('terminal.ansiYellow'));
    } else if (element.value.match(/\w+@\w+.\w+/)) {
      // TODO: check if user is active in the org -> if not then use `disabledForeground`
      treeItem.iconPath = new vscode.ThemeIcon('person', new vscode.ThemeColor('icon.foreground'));
    } else {
      treeItem.iconPath = new vscode.ThemeIcon('organization', new vscode.ThemeColor('icon.foreground'));
    }
    return treeItem;
  } 
}

export class FlagsByRolloutTreeViewProvider extends FlagsByCategoryTreeProvider {
  constructor(outlineStore: OutlineStore, visibility: Visibility) {
    super(outlineStore, visibility, 'allRollouts', 'rolloutState');
  }

  protected getValueTreeItem(element: FeatureGroup) {
    return new ValueTreeItem(element, element => getRolloutStateIconPath(element.value as RolloutState));
  } 
}
