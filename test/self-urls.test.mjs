// GitHub Pages paths are case-sensitive: the site lives at /VOCAL-RANGE-DETECTOR/.
// A lowercase self-reference 404s for crawlers, og:image consumers and curl
// (the lowercase redirect stub only helps JS-running browsers). So the repo
// name is banned in any other casing, in every tracked text file, URL or not.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const REPO_NAME = 'VOCAL-RANGE-DETECTOR';
const ROOT = fileURLToPath(new URL('..', import.meta.url));

// git grep -I scans every tracked text file; exit 1 means no match.
function gitGrep(args) {
  try {
    return execFileSync('git', ['grep', '-I', '-n', ...args], { cwd: ROOT, encoding: 'utf8' });
  } catch (err) {
    if (err.status === 1) return '';
    throw err;
  }
}

test('repo name is spelled exactly VOCAL-RANGE-DETECTOR everywhere', () => {
  const pattern = 'vocal[-_]?range[-_]?detector';
  const needle = new RegExp(pattern, 'gi');
  const offenders = gitGrep(['-i', '-E', pattern])
    .split('\n')
    .filter((line) => [...line.matchAll(needle)].some((m) => m[0] !== REPO_NAME));
  assert.deepEqual(offenders, [], `wrong-case repo name:\n${offenders.join('\n')}`);
});

test('the scan sees tracked files (guard against an empty scan)', () => {
  assert.match(gitGrep(['-F', REPO_NAME, '--', 'index.html']), /^index\.html:/);
});
