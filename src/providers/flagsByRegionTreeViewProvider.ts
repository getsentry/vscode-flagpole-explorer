import * as vscode from 'vscode';
import OutlineStore from '../stores/outlineStore';
import { FeatureTreeItem, FileTreeItem } from '../treeview/treeViewItems';
import { LogicalFeature } from '../transform/transformers';
import { getDisambiguatedLabel } from '../utils/getDisambiguatedLabel';
import { byName } from './allFlagsSnapshot';

type TreeViewElement = vscode.Uri | LogicalFeature;

export default class FlagsByRegionTreeViewProvider implements vscode.TreeDataProvider<TreeViewElement> {
  private didChangeTreeData = new vscode.EventEmitter<TreeViewElement | undefined | null | void>();
  public onDidChangeTreeData = this.didChangeTreeData.event;

  constructor(private outlineStore: OutlineStore) {
    this.outlineStore.event(() => {
      this.didChangeTreeData.fire(undefined);
    });
  }

  public async getTreeItem(element: TreeViewElement): Promise<vscode.TreeItem> {
    if (element instanceof vscode.Uri) {
      const outline = await this.outlineStore.getOutline(element);
      const label = getDisambiguatedLabel(element, this.outlineStore.knownUris());
      return new FileTreeItem(element, String(outline?.map?.allFeatures.length ?? ''), label);
    } else {
      return new FeatureTreeItem(element);
    }
  }

  public async getChildren(element?: TreeViewElement): Promise<TreeViewElement[]> {
    if (!element) {
      await this.outlineStore.whenReady();
      const uris = this.outlineStore.knownUris();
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
