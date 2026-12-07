import * as vscode from 'vscode';
import OutlineStore, { Outline } from '../stores/outlineStore';
import { Visibility } from '../stores/fileVisibility';
import { LogicalFeature } from '../transform/transformers';
import { FeatureTreeItem } from '../treeview/treeViewItems';
import { getDisambiguatedLabel } from '../utils/getDisambiguatedLabel';

/**
 * The flags of every known file at one moment, for views that merge all
 * regions into one list. Providers keep one snapshot until the store changes,
 * so `getChildren` and `getParent` hand VS Code the same element objects.
 */
export class AllFlagsSnapshot {
  private constructor(
    public readonly outlines: Outline[],
    private readonly regionLabels: undefined | Map<string, string>,
  ) {}

  public static async load(store: OutlineStore, visibility: Visibility): Promise<AllFlagsSnapshot> {
    await store.whenReady();
    const outlines = (await store.allOutlines()).filter(outline => visibility.isVisible(outline.uri));
    const uris = outlines.map(outline => outline.uri);
    const populated = outlines.filter(outline => outline.map?.allFeatures.length);
    // Most region files are empty; naming the region only helps once flags
    // with the same name can come from more than one file.
    const regionLabels = populated.length > 1
      ? new Map(uris.map(uri => [uri.toString(), getDisambiguatedLabel(uri, uris)]))
      : undefined;
    return new AllFlagsSnapshot(outlines, regionLabels);
  }

  public get features(): LogicalFeature[] {
    return this.outlines.flatMap(outline => outline.map?.allFeatures ?? []);
  }

  public featureTreeItem(feature: LogicalFeature): vscode.TreeItem {
    const item = new FeatureTreeItem(feature);
    item.description = this.regionLabels?.get(feature.uri.toString());
    return item;
  }
}

export function byName(a: LogicalFeature, b: LogicalFeature): number {
  return a.name.localeCompare(b.name) || a.uri.path.localeCompare(b.uri.path);
}
