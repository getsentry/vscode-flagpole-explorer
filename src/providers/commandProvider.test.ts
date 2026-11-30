import * as assert from '../test-utils/assert';
import * as vscode from 'vscode';
import CommandProvider from './commandProvider';

async function openEditor(content: string): Promise<vscode.TextEditor> {
  const document = await vscode.workspace.openTextDocument({ language: 'yaml', content });
  return vscode.window.showTextDocument(document);
}

suite('CommandProvider', () => {
  const provider = new CommandProvider({} as vscode.ExtensionContext);

  teardown(async () => {
    await vscode.commands.executeCommand('workbench.action.revertAndCloseActiveEditor');
  });

  suite('addFeature', () => {
    test('inserts a feature at the first line of the document', async () => {
      const editor = await openEditor('options:\n');

      await provider.addFeature(editor, {} as vscode.TextEditorEdit, new vscode.Position(0, 0));

      const text = editor.document.getText();
      assert.ok(text.startsWith('  feature.organizations:my-new-flag:\n'), text);
      assert.ok(text.endsWith('    segments: []\noptions:\n'), text);
    });

    test('inserts a feature into an empty document', async () => {
      const editor = await openEditor('');

      await provider.addFeature(editor, {} as vscode.TextEditorEdit, new vscode.Position(0, 0));

      assert.ok(editor.document.getText().startsWith('  feature.organizations:my-new-flag:\n'));
    });

    test('separates the new feature from a feature on the line above', async () => {
      const editor = await openEditor('options:\n  feature.organizations:a:\n    enabled: true\n');

      await provider.addFeature(editor, {} as vscode.TextEditorEdit, new vscode.Position(3, 0));

      const lines = editor.document.getText().split('\n');
      assert.strictEqual(lines[3], '');
      assert.strictEqual(lines[4], '  feature.organizations:my-new-flag:');
    });

    test('does not add a blank line directly below options:', async () => {
      const editor = await openEditor('options:\n');

      await provider.addFeature(editor, {} as vscode.TextEditorEdit, new vscode.Position(1, 0));

      const lines = editor.document.getText().split('\n');
      assert.strictEqual(lines[1], '  feature.organizations:my-new-flag:');
    });
  });
});
