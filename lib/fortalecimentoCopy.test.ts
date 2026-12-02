import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const copyDirs = ['app', 'components', 'content', 'hooks', 'lib', 'types'];
const oldLabel = /musculaç|musculacao/i;

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.(ts|tsx)$/.test(entry) && !/\.test\.tsx?$/.test(entry) ? [path] : [];
  });
}

describe('rótulo do fortalecimento', () => {
  it('nenhum texto do app usa o nome antigo "musculação"', () => {
    const offenders = copyDirs
      .flatMap((dir) => sourceFiles(join(process.cwd(), dir)))
      .filter((path) => oldLabel.test(readFileSync(path, 'utf8')))
      .map((path) => path.replace(`${process.cwd()}/`, ''));
    assert.deepEqual(offenders, []);
  });
});
