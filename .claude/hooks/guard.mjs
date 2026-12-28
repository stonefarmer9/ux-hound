// Blocks actions that would break our workflow. Run before tool calls by .claude/settings.json.
// This catches mistakes early and explains them. The hooks in .githooks/ and the branch rules on
// GitHub are the stronger layers behind it.
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, isAbsolute, relative, resolve } from 'node:path';
import { text } from 'node:stream/consumers';

const ANSWERS = /hollowmere\S*answers|answer-key|desktop\/(\S*answers|\S*\*)/i;
const DESKTOP = /(^|[\s"'/~])desktop(\/|[\s"']|$)/i;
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

// Messages often describe blocked commands, so leave their text out of the check.
const withoutMessages = (command) =>
  command.replace(/(\s-[a-z]*m|\s--(?:message|title|body))[\s=]+("(?:\\.|[^"\\])*"|'[^']*')/g, '$1 text');

// Finds git however it is started: a full path, a wrapper such as env, or inside bash -c.
const GIT_COMMAND =
  /(?:^|[\s(`"'/])git\s+((?:(?:-C|-c|--git-dir|--work-tree)[\s=]+\S+\s+|--?[\w-]+(?:=\S+)?\s+)*)([a-z][\w-]*)(.*)$/s;

function checkGit(command, cwd) {
  const match = command.match(GIT_COMMAND);
  if (!match) return;
  const [, options, action, rest] = match;
  const otherFolder = options.match(/-C\s+(\S+)/)?.[1];
  const folder = otherFolder ? resolve(cwd, otherFolder) : cwd;
  const words = rest.replace(/["'`)]/g, ' ').split(/\s+/).filter(Boolean);
  const has = (pattern) => words.some((word) => pattern.test(word));

const readsHooksPath = action === 'config' && /^\s+--get\s+core\.hookspath\s*$/i.test(rest);
if (/hookspath/i.test(options) || (/hookspath/i.test(rest) && !readsHooksPath)) deny('Git hooks must stay on.'); 
if (action === 'commit' && has(/^(--no-verify|-[a-z]*n[a-z]*)$/)) {
    deny('Checks must not be skipped. Fix what they report.');
  }
  if (WRITES_HISTORY.includes(action) && onMain(folder)) {
    deny('You are on main. Switch to the issue branch in a separate command, then try again.');
  }
  if (action === 'update-ref' || (action === 'branch' && has(/^main$/) && has(/^-[dDfmM]|^--(delete|force|move)/))) {
    deny('Never move or delete main.');
  }
  if (action === 'push') {
    if (has(/^--no-verify$/)) deny('Checks must not be skipped. Fix what they report.');
    if (has(/^(-f|--force.*|\+.+)$/)) deny('Force pushing is not allowed.');
    if (onMain(folder) || has(/^(--all|--mirror|(.*:)?(refs\/heads\/)?main)$/)) {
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
    const command = withoutMessages(input.command);
    if (ANSWERS.test(command)) deny('The answer key is off limits. See CLAUDE.md.');
    if (DESKTOP.test(command)) deny('Nothing in this project needs the Desktop, and the answer key is kept there.');
    if (/\bgh\s+pr\s+merge\b/.test(command)) deny('Only Georges merges pull requests.');
    command.split(/&&|\|\||[;|\n]/).forEach((part) => checkGit(part, cwd));
    if (STORE.test(command)) {
      respond('ask', 'This command touches the test store. Check it cannot read the answers folder.');
    }
  } else {
    const path = resolve(cwd, input.file_path ?? input.notebook_path ?? input.path ?? '.').replaceAll('\\', '/');
    const target = `${path}/${input.pattern ?? ''}/${input.glob ?? ''}`;
    if (DESKTOP.test(path) || ANSWERS.test(path) || (STORE.test(target) && /answers|answer-key/i.test(target))) {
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
