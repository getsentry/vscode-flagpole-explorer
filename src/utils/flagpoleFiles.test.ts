import * as assert from '../test-utils/assert';
import * as vscode from 'vscode';
import { getRegion, isFlagpoleFile } from './flagpoleFiles';

const root = 'file:///code/sentry-options-automator/option-values';

suite('flagpoleFiles', () => {
  test('matches values.yaml in any getsentry-features region', () => {
    for (const region of ['default', 'us', 'de', 'control-silo', 's4s2']) {
      const uri = vscode.Uri.parse(`${root}/getsentry-features/${region}/values.yaml`);
      assert.strictEqual(isFlagpoleFile(uri), true);
      assert.strictEqual(getRegion(uri), region);
    }
  });

  test('ignores values.yaml owned by other option namespaces', () => {
    for (const namespace of ['getsentry', 'seer', 'snuba', 'launchpad']) {
      const uri = vscode.Uri.parse(`${root}/${namespace}/default/values.yaml`);
      assert.strictEqual(isFlagpoleFile(uri), false);
      assert.strictEqual(getRegion(uri), undefined);
    }
  });

  test('ignores other files and nesting inside getsentry-features', () => {
    const paths = [
      `${root}/getsentry-features/default/other.yaml`,
      `${root}/getsentry-features/values.yaml`,
      `${root}/getsentry-features/default/nested/values.yaml`,
      'file:///code/sentry-options-automator/options/default/flagpole.yaml',
    ];
    for (const path of paths) {
      assert.strictEqual(isFlagpoleFile(vscode.Uri.parse(path)), false, path);
    }
  });
});
