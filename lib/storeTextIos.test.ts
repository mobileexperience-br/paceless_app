import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(import.meta.dirname, '..');
const SHARED_FILES = [
  'content/faq.ts',
  'content/legal/terms.ts',
  'content/legal/privacyRights.ts',
  'components/SubscriptionDisclosure.tsx',
  'components/devices/HubActions.tsx',
  'lib/platform/socialAuth.ts',
  'lib/storeLinks.ts',
  'lib/platform/healthConnectHub.ts',
  'lib/platform/healthConnectStoreLinks.ts',
];
const GOOGLE_PLAY_PATTERN = /google play|play store|play\.google|market:\/\//i;

describe('texto e links compartilhados sem Google Play', () => {
  for (const file of SHARED_FILES) {
    it(`${file} nao cita Google Play`, () => {
      const source = readFileSync(join(ROOT, file), 'utf8');
      assert.equal(GOOGLE_PLAY_PATTERN.test(source), false);
    });
  }
});
