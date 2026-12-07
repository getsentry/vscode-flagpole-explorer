import * as assert from '../test-utils/assert';
import { isInHiddenFolder } from './fileVisibility';

suite('isInHiddenFolder', () => {
  test('is true when any folder starts with a dot', () => {
    assert.strictEqual(isInHiddenFolder('.claude/worktrees/wt/option-values/getsentry-features/default/values.yaml'), true);
    assert.strictEqual(isInHiddenFolder('nested/.worktrees/wt/values.yaml'), true);
  });

  test('is false for ordinary folders', () => {
    assert.strictEqual(isInHiddenFolder('option-values/getsentry-features/default/values.yaml'), false);
    assert.strictEqual(isInHiddenFolder('values.yaml'), false);
  });

  test('ignores a dot in the file name itself', () => {
    assert.strictEqual(isInHiddenFolder('option-values/.values.yaml'), false);
  });
});
