import * as vscode from 'vscode';
import OutlineStore from '../stores/outlineStore';
import { Visibility } from '../stores/fileVisibility';
import { FeatureTreeItem, FileTreeItem } from '../treeview/treeViewItems';
import { LogicalFeature } from '../transform/transformers';
import { getDisambiguatedLabel } from '../utils/getDisambiguatedLabel';
import { byName } from './allFlagsSnapshot';

type TreeViewElement = vscode.Uri | LogicalFeature;

export default class FlagsByRegionTreeViewProvider implements vscode.TreeDataProvider<TreeViewElement> {
  private didChangeTreeData = new vscode.EventEmitter<TreeViewElement | undefined | null | void>();
  public onDidChangeTreeData = this.didChangeTreeData.event;

  constructor(private outlineStore: OutlineStore, private visibility: Visibility) {
    const refresh = () => this.didChangeTreeData.fire(undefined);
    this.outlineStore.event(refresh);
    this.visibility.onDidChange(refresh);
  }

  private visibleUris(): vscode.Uri[] {
    return this.outlineStore.knownUris().filter(uri => this.visibility.isVisible(uri));
  }

  public async getTreeItem(element: TreeViewElement): Promise<vscode.TreeItem> {
    if (element instanceof vscode.Uri) {
      const outline = await this.outlineStore.getOutline(element);
      const label = getDisambiguatedLabel(element, this.visibleUris());
      return new FileTreeItem(element, String(outline?.map?.allFeatures.length ?? ''), label);
    } else {
      return new FeatureTreeItem(element);
    }
  }

  public async getChildren(element?: TreeViewElement): Promise<TreeViewElement[]> {
    if (!element) {
      await this.outlineStore.whenReady();
      const uris = this.visibleUris();
      const label = (uri: vscode.Uri) => getDisambiguatedLabel(uri, uris);
      return uris.toSorted((a, b) => label(a).localeCompare(label(b)));
    } else if (element instanceof vscode.Uri) {
      const outline = await this.outlineStore.getOutline(element);
      return (outline?.map?.allFeatures ?? []).toSorted(byName);
    } else {
      return [];
    }
  }

  getParent(element: TreeViewElement): undefined | TreeViewElement {
    if (element instanceof vscode.Uri) {
      return undefined;
    } else {
      return element.uri;
    }
  }
}
