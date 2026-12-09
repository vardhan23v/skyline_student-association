import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * The frontend keeps a copy of the password rules and the common-password list so it can build without reaching
 * outside its Vercel root directory. The backend copy remains the source of truth: this test fails if they drift.
 */
const root = path.resolve(__dirname, '../..');
const read = (rel: string) => readFileSync(path.join(root, rel), 'utf8');

describe('frontend mirrors of backend password data', () => {
  it('keeps password-rules.ts byte-identical', () => {
    expect(read('frontend/src/lib/password-rules.ts')).toBe(read('backend/src/lib/password-rules.ts'));
  });

  it('keeps common-passwords.txt byte-identical', () => {
    expect(read('frontend/src/data/common-passwords.txt')).toBe(read('backend/data/common-passwords.txt'));
  });
});
