import * as vscode from 'vscode';

// Other `option-values/*/` folders also hold a `values.yaml`, so the
// `getsentry-features` parent is what marks a file as flag definitions.
const REGION_FILE = /\/getsentry-features\/([^/]+)\/values\.yaml$/;

/**
 * Returns the region name (`default`, `us`, ...) of a
 * `getsentry-features/<region>/values.yaml` file, or `undefined` for any other path.
 */
export function getRegion(uri: vscode.Uri): string | undefined {
  return REGION_FILE.exec(uri.path)?.[1];
}

export function isFlagpoleFile(uri: vscode.Uri): boolean {
  return getRegion(uri) !== undefined;
}
