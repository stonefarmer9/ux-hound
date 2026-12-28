import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, realpathSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

const guard = fileURLToPath(new URL('./guard.mjs', import.meta.url));

function repoOn(branch) {
  const folder = realpathSync(mkdtempSync(join(tmpdir(), 'guard-')));
  execFileSync('git', ['init', '-q', '-b', branch], { cwd: folder });
  return folder;
}

const main = repoOn('main');
const feature = repoOn('12-near-miss-rule');

function decide(tool, input, cwd = feature) {
  const result = spawnSync('node', [guard], {
    encoding: 'utf8',
    env: { ...process.env, CLAUDE_PROJECT_DIR: cwd },
    input: typeof input === 'string' ? input : JSON.stringify({ tool_name: tool, tool_input: input, cwd }),
  });
  if (result.status !== 0) return `exit ${result.status}`;
  return result.stdout ? JSON.parse(result.stdout).hookSpecificOutput.permissionDecision : 'no opinion';
}

const bash = (command, cwd) => decide('Bash', { command }, cwd);

const cases = [
  ['deny', 'committing on main', () => bash('git commit -m "x"', main)],
  ['deny', 'committing on main after another command', () => bash('git add . && git commit -m "x"', main)],
  ['deny', 'committing on main from elsewhere', () => bash(`git -C ${main} commit -m "x"`)],
  ['no opinion', 'committing on an issue branch', () => bash('git commit -m "x"')],
  ['no opinion', 'creating a branch from main', () => bash('git switch -c 12-near-miss-rule', main)],
  ['deny', 'skipping checks', () => bash('git commit --no-verify -m "x"')],
  ['deny', 'a bare push from main', () => bash('git push', main)],
  ['deny', 'pushing to main from a branch', () => bash('git push -u origin HEAD:main')],
  ['deny', 'force pushing', () => bash('git push --force-with-lease')],
  ['no opinion', 'pushing an issue branch', () => bash('git push -u origin 12-near-miss-rule')],
  ['no opinion', 'pushing a branch with main in its name', () => bash('git push origin 9-main-menu')],
  ['deny', 'editing on main', () => decide('Edit', { file_path: join(main, 'a.ts') }, main)],
  ['deny', 'writing in a new folder on main', () => decide('Write', { file_path: join(main, 'x/y/a.ts') }, main)],
  ['no opinion', 'editing on an issue branch', () => decide('Edit', { file_path: join(feature, 'a.ts') })],
  ['no opinion', 'writing outside the project', () => decide('Write', { file_path: join(tmpdir(), 'plan.md') }, main)],
  ['deny', 'reading the answer key', () => decide('Read', { file_path: '/x/hollowmere-store/answers/answer-key.json' })],
  ['deny', 'printing the answer key', () => bash('cat ../hollowmere-store/answers/answer-key.json')],
  ['deny', 'searching the whole store', () => decide('Grep', { pattern: 'px', path: '/x/hollowmere-store' })],
  ['ask', 'other commands on the store', () => bash('grep -r px ~/Projects/hollowmere-store')],
  ['no opinion', 'reading the store source', () => decide('Read', { file_path: '/x/hollowmere-store/src/App.tsx' })],
  ['exit 2', 'input it does not understand', () => decide('Bash', 'not json')],
];

for (const [expected, name, run] of cases) {
  test(`${name}: ${expected}`, () => assert.equal(run(), expected));
}
