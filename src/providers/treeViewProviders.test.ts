import * as assert from '../test-utils/assert';
import * as vscode from 'vscode';
import OutlineStore from '../stores/outlineStore';
import { Visibility } from '../stores/fileVisibility';
import { LogicalFeature } from '../transform/transformers';
import FlagsByNameTreeViewProvider from './flagsByNameTreeViewProvider';
import FlagsByRegionTreeViewProvider from './flagsByRegionTreeViewProvider';
import { FlagsByOwnerTreeViewProvider } from './flagsByCategoryTreeProvider';

function makeSymbol(name: string, detail: string, children: vscode.DocumentSymbol[] = []): vscode.DocumentSymbol {
  const range = new vscode.Range(0, 0, 0, 0);
  const sym = new vscode.DocumentSymbol(name, detail, vscode.SymbolKind.Property, range, range);
  sym.children = children;
  return sym;
}

function makeSegment(index: number, conditions: vscode.DocumentSymbol[]): vscode.DocumentSymbol {
  const conditionsSymbol = makeSymbol('conditions', conditions.length ? (undefined as unknown as string) : '[]', conditions);
  return makeSymbol(String(index), '', [makeSymbol('rollout', '100'), conditionsSymbol]);
}

const orgCondition = makeSymbol('0', '', [
  makeSymbol('operator', 'in'),
  makeSymbol('property', 'organization_slug'),
  makeSymbol('value', 'sentry'),
]);

function makeFeature(name: string, owner: string, {extraSegments = false} = {}): vscode.DocumentSymbol {
  // A GA segment followed by a conditional one is what "With problems" flags.
  const segments = extraSegments ? [makeSegment(0, []), makeSegment(1, [orgCondition])] : [];
  return makeSymbol(`feature.organizations:${name}`, '', [
    makeSymbol('created_at', '2026-01-01'),
    makeSymbol('owner', owner),
    makeSymbol('segments', '', segments),
  ]);
}

const regionUri = (region: string) =>
  vscode.Uri.parse(`file:///automator/option-values/getsentry-features/${region}/values.yaml`);

/** Hides any file whose path contains `/.hidden/` until `showHidden` is set. */
class FakeVisibility implements Visibility {
  private didChange = new vscode.EventEmitter<void>();
  public onDidChange = this.didChange.event;
  private showHidden = false;

  isVisible(uri: vscode.Uri): boolean {
    return this.showHidden || !uri.path.includes('/.hidden/');
  }

  setShowHidden(value: boolean) {
    this.showHidden = value;
    this.didChange.fire();
  }
}

const visible = new FakeVisibility();

class FakeOutlineStore extends OutlineStore {
  constructor(private files: Map<string, vscode.DocumentSymbol[]>) {
    super();
  }

  protected override fetchSymbols(uri: vscode.Uri): Promise<undefined | vscode.DocumentSymbol[]> {
    return Promise.resolve([makeSymbol('options', '', this.files.get(uri.toString()) ?? [])]);
  }

  protected override getDocumentVersion(): undefined {
    return undefined;
  }
}

/** Keys are region names, or a `prefix:region` pair for another checkout. */
async function makeStore(files: Record<string, vscode.DocumentSymbol[]>): Promise<OutlineStore> {
  const uriFor = (key: string) => {
    const [prefix, region] = key.includes(':') ? key.split(':') : ['/automator', key];
    return vscode.Uri.parse(`file://${prefix}/option-values/getsentry-features/${region}/values.yaml`);
  };
  const store = new FakeOutlineStore(new Map(Object.entries(files).map(([key, features]) => [uriFor(key).toString(), features])));
  for (const key of Object.keys(files)) {
    await store.fire({uri: uriFor(key)});
  }
  store.markReady();
  return store;
}

const names = (features: LogicalFeature[]) => features.map(feature => feature.name.replace('feature.organizations:', ''));

suite('tree view providers', () => {
  suite('By Region', () => {
    test('lists regions A–Z, each with its flags A–Z', async () => {
      const store = await makeStore({
        us: [],
        default: [makeFeature('zebra', 'team-a'), makeFeature('apple', 'team-b')],
        de: [],
      });
      const provider = new FlagsByRegionTreeViewProvider(store, visible);

      const regions = await provider.getChildren() as vscode.Uri[];
      const labels = await Promise.all(regions.map(async uri => (await provider.getTreeItem(uri)).label));
      assert.deepStrictEqual(labels, ['de', 'default', 'us']);

      const flags = await provider.getChildren(regionUri('default')) as LogicalFeature[];
      assert.deepStrictEqual(names(flags), ['apple', 'zebra']);
    });
  });

  suite('By Name', () => {
    test('lists every flag A–Z with no region level', async () => {
      const store = await makeStore({
        default: [makeFeature('zebra', 'team-a'), makeFeature('apple', 'team-b')],
        us: [],
      });
      const provider = new FlagsByNameTreeViewProvider(store, visible);

      const flags = await provider.getChildren();
      assert.deepStrictEqual(names(flags), ['apple', 'zebra']);
      assert.strictEqual(provider.getParent(), undefined);
      assert.strictEqual((await provider.getTreeItem(flags[0])).description, undefined);
    });

    test('names the region once more than one file has flags', async () => {
      const store = await makeStore({
        default: [makeFeature('shared', 'team-a')],
        us: [makeFeature('shared', 'team-a')],
      });
      const provider = new FlagsByNameTreeViewProvider(store, visible);

      const flags = await provider.getChildren();
      const descriptions = await Promise.all(flags.map(async flag => (await provider.getTreeItem(flag)).description));
      assert.deepStrictEqual(descriptions, ['default', 'us']);
    });

    test('include narrows the list, as the "With problems" view does', async () => {
      const store = await makeStore({
        default: [makeFeature('fine', 'team-a'), makeFeature('broken', 'team-a', {extraSegments: true})],
      });
      const provider = new FlagsByNameTreeViewProvider(store, visible, feature => feature.hasExtraSegments);

      assert.deepStrictEqual(names(await provider.getChildren()), ['broken']);
    });
  });

  suite('By Owner', () => {
    test('merges owners across files and reveals a flag under its owner', async () => {
      const store = await makeStore({
        default: [makeFeature('b-flag', 'team-a'), makeFeature('c-flag', 'team-b')],
        us: [makeFeature('a-flag', 'team-a')],
      });
      const provider = new FlagsByOwnerTreeViewProvider(store, visible);

      const owners = await provider.getChildren();
      const ownerLabels = await Promise.all(owners.map(async owner => (await provider.getTreeItem(owner)).label));
      assert.deepStrictEqual(ownerLabels, ['team-a', 'team-b']);

      const teamA = await provider.getChildren(owners[0]) as LogicalFeature[];
      assert.deepStrictEqual(names(teamA), ['a-flag', 'b-flag']);

      // reveal() walks up with getParent and needs the same object getChildren gave.
      assert.strictEqual(await provider.getParent(teamA[0]), owners[0]);
      assert.strictEqual(await provider.getParent(owners[0]), undefined);
    });
  });

  suite('hidden folders', () => {
    const worktree = '/automator/.hidden/worktrees/wt';

    test('leaves files in hidden folders out of every view, with short labels', async () => {
      const store = await makeStore({
        default: [makeFeature('flag', 'team-a')],
        [`${worktree}:default`]: [makeFeature('flag', 'team-a')],
      });
      const visibility = new FakeVisibility();

      const byRegion = new FlagsByRegionTreeViewProvider(store, visibility);
      const regions = await byRegion.getChildren() as vscode.Uri[];
      assert.deepStrictEqual(await Promise.all(regions.map(async uri => (await byRegion.getTreeItem(uri)).label)), ['default']);

      const byName = new FlagsByNameTreeViewProvider(store, visibility);
      const flags = await byName.getChildren();
      assert.strictEqual(flags.length, 1);
      assert.strictEqual((await byName.getTreeItem(flags[0])).description, undefined);

      const byOwner = new FlagsByOwnerTreeViewProvider(store, visibility);
      const [teamA] = await byOwner.getChildren();
      assert.strictEqual((await byOwner.getChildren(teamA)).length, 1);
    });

    test('toggling the setting refreshes the views to include them', async () => {
      const store = await makeStore({
        default: [makeFeature('flag', 'team-a')],
        [`${worktree}:default`]: [makeFeature('flag', 'team-a')],
      });
      const visibility = new FakeVisibility();
      const byName = new FlagsByNameTreeViewProvider(store, visibility);
      assert.strictEqual((await byName.getChildren()).length, 1);

      let refreshed = false;
      byName.onDidChangeTreeData(() => { refreshed = true; });
      visibility.setShowHidden(true);

      assert.ok(refreshed);
      const flags = await byName.getChildren();
      const descriptions = await Promise.all(flags.map(async flag => (await byName.getTreeItem(flag)).description));
      assert.deepStrictEqual(descriptions, ['wt/default', 'automator/default']);
    });
  });
});
