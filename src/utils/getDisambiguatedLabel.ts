import * as vscode from 'vscode';
import { getRegion } from './flagpoleFiles';

/**
 * Every region's file is named `values.yaml`, so the basename tells nothing
 * apart; the region folder is the name people know.
 */
function labelSegments(uri: vscode.Uri): string[] {
  const segments = uri.path.split('/').filter(Boolean);
  return getRegion(uri) === undefined ? segments : segments.slice(0, -1);
}

/**
 * Returns a label for `uri` using just enough trailing path segments to tell
 * it apart from every other uri in `allUris`. Checkouts and worktrees of the
 * same repo have identical relative paths, so this walks up the path only as
 * far as needed.
 */
export function getDisambiguatedLabel(uri: vscode.Uri, allUris: vscode.Uri[]): string {
  const segments = labelSegments(uri);
  const otherSegments = allUris
    .filter(other => other.toString() !== uri.toString())
    .map(labelSegments);

  let length = 1;
  while (length < segments.length) {
    const suffix = segments.slice(-length).join('/');
    const collides = otherSegments.some(other => other.slice(-length).join('/') === suffix);
    if (!collides) {
      break;
    }
    length++;
  }

  return segments.slice(-length).join('/');
}
