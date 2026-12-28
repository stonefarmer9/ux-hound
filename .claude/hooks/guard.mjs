// Blocks actions that would break our workflow. Run before tool calls by .claude/settings.json.
// This catches mistakes. It is not a security boundary: a script can still get round it.
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, isAbsolute, relative, resolve } from 'node:path';
import { text } from 'node:stream/consumers';

const ANSWERS = /hollowmere-store\S*answers|answer-key\.json/i;
const STORE = /hollowmere-store/i;
const WRITES_HISTORY = ['commit', 'merge', 'cherry-pick', 'revert', 'rebase', 'am'];

function respond(permissionDecision, permissionDecisionReason) {
  const hookSpecificOutput = { hookEventName: 'PreToolUse', permissionDecision, permissionDecisionReason };
  console.log(JSON.stringify({ hookSpecificOutput }));
  process.exit(0);
}

const deny = (reason) => respond('deny', reason);

function git(folder, ...args) {
  try {
    const options = { cwd: folder, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] };
    return execFileSync('git', args, options).trim();
  } catch {
    return undefined;
  }
}

const onMain = (folder) => git(folder, 'branch', '--show-current') === 'main';

function nearestFolder(path) {
  let folder = dirname(path);
  while (!existsSync(folder)) folder = dirname(folder);
  return folder;
}

function checkGit(command, cwd) {
  const match = command.trim().match(/^git\s+(?:-C\s+(\S+)\s+)?([\w-]+)(.*)$/s);
  if (!match) return;
  const [, otherFolder, action, rest] = match;
  const folder = otherFolder ? resolve(cwd, otherFolder) : cwd;
  const words = rest.split(/\s+/).filter(Boolean);

  if ((action === 'commit' || action === 'push') && words.includes('--no-verify')) {
    deny('Checks must not be skipped. Fix what they report.');
  }
  if (WRITES_HISTORY.includes(action) && onMain(folder)) {
    deny('You are on main. Switch to the issue branch in a separate command, then try again.');
  }
  if (action === 'push') {
    if (words.some((word) => /^(-f|--force.*|\+.+)$/.test(word))) deny('Force pushing is not allowed.');
    if (onMain(folder) || words.some((word) => /^(.*:)?(refs\/heads\/)?main$/.test(word))) {
      deny('Never push to main. Push the issue branch and open a pull request.');
    }
  }
}

function checkEdit(path, projectFolder) {
  const fromProject = relative(projectFolder, path);
  if (fromProject.startsWith('..') || isAbsolute(fromProject)) return;
  if (onMain(nearestFolder(path))) {
    deny('You are on main. Get the plan approved and create the issue branch before changing files.');
  }
}

try {
  const { tool_name: tool, tool_input: input, cwd } = JSON.parse(await text(process.stdin));
  const projectFolder = process.env.CLAUDE_PROJECT_DIR ?? cwd;

  if (tool === 'Bash') {
    if (ANSWERS.test(input.command)) deny('The answer key is off limits. See CLAUDE.md.');
    input.command.split(/&&|\|\||[;|\n]/).forEach((part) => checkGit(part, cwd));
    if (STORE.test(input.command)) {
      respond('ask', 'This command touches the test store. Check it cannot read the answers folder.');
    }
  } else {
    const path = resolve(cwd, input.file_path ?? input.notebook_path ?? input.path ?? '.');
    const target = `${path}/${input.pattern ?? ''}/${input.glob ?? ''}`;
    if (ANSWERS.test(path) || (STORE.test(target) && /answers|answer-key/i.test(target))) {
      deny('The answer key is off limits. See CLAUDE.md.');
    }
    if ((tool === 'Grep' || tool === 'Glob') && /hollowmere-store\/?$/i.test(path)) {
      deny('Search a folder inside the store, such as src, so the answer key is left out.');
    }
    if (['Edit', 'Write', 'NotebookEdit'].includes(tool)) checkEdit(path, projectFolder);
  }
} catch (error) {
  console.error(`The workflow guard failed, so this action was blocked: ${error}`);
  process.exit(2);
}
