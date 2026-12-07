import * as assert from '../test-utils/assert';
import * as vscode from 'vscode';
import { getDisambiguatedLabel } from './getDisambiguatedLabel';

const region = (prefix: string, name: string) =>
  vscode.Uri.parse(`file://${prefix}/option-values/getsentry-features/${name}/values.yaml`);

suite('getDisambiguatedLabel', () => {
  test('labels a region file by its region, even when it is the only one', () => {
    const uri = region('/repo', 'default');
    assert.strictEqual(getDisambiguatedLabel(uri, [uri]), 'default');
    assert.strictEqual(getDisambiguatedLabel(uri, []), 'default');
  });

  test('labels each region of one checkout by its region', () => {
    const uris = ['control-silo', 'de', 'default', 'us'].map(name => region('/repo', name));

    assert.deepStrictEqual(
      uris.map(uri => getDisambiguatedLabel(uri, uris)),
      ['control-silo', 'de', 'default', 'us'],
    );
  });

  test('adds parent segments when the same region exists in two checkouts', () => {
    const a = region('/repo', 'default');
    const b = region('/repo/.claude/worktrees/seer-agent-autofix-flag', 'default');
    const c = region('/repo', 'us');

    assert.strictEqual(
      getDisambiguatedLabel(a, [a, b, c]),
      'repo/option-values/getsentry-features/default',
    );
    assert.strictEqual(
      getDisambiguatedLabel(b, [a, b, c]),
      'seer-agent-autofix-flag/option-values/getsentry-features/default',
    );
    assert.strictEqual(getDisambiguatedLabel(c, [a, b, c]), 'us');
  });

  test('keeps the basename for files from a custom pattern', () => {
    const a = vscode.Uri.parse('file:///repo-one/options/default/flagpole.yaml');
    const b = vscode.Uri.parse('file:///repo-two/options/default/flagpole.yaml');
    const c = vscode.Uri.parse('file:///repo/other.yaml');

    assert.strictEqual(getDisambiguatedLabel(c, [a, b, c]), 'other.yaml');
    assert.strictEqual(getDisambiguatedLabel(a, [a, b, c]), 'repo-one/options/default/flagpole.yaml');
    assert.strictEqual(getDisambiguatedLabel(b, [a, b, c]), 'repo-two/options/default/flagpole.yaml');
  });
});
