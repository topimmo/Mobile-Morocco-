import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../src/components/admin/AdminModerationQueue.tsx', import.meta.url), 'utf8');

test('opening moderation queue does not invoke one preview function per pending media row', () => {
  assert.match(source, /setMedia\(\(mediaResult\.data \|\| \[\]\) as PendingMedia\[\]\)/);
  assert.doesNotMatch(source, /Promise\.all\(pendingMedia\.map/);
  assert.doesNotMatch(source, /mediaWithPreviews/);
});

test('secure media previews are generated only after an explicit administrator action', () => {
  assert.match(source, /const loadMediaPreview = async \(id: string\)/);
  assert.match(source, /onClick=\{\(\) => void loadMediaPreview\(entry\.id\)\}/);
  assert.match(source, /action: 'preview', id/);
  assert.match(source, /previewLoadingId === entry\.id/);
});

test('media approval remains blocked until a secure preview has been loaded', () => {
  assert.match(source, /disabled=\{actionId===entry\.id \|\| !entry\.previewUrl\}/);
  assert.match(source, /action: 'review', id, status/);
});
