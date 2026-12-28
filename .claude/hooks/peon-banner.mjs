// Shows a banner when the peon subagent starts and stops. Run by the hooks in .claude/settings.json.
import { execFile } from 'node:child_process';
import { text } from 'node:stream/consumers';

const banners = {
  start: {
    title: 'Work, work',
    art: `
█   █   ███   ████   █   █
█   █  █   █  █   █  █  █
█ █ █  █   █  ████   ███
██ ██  █   █  █  █   █  █    █
█   █   ███   █   █  █   █  █

█   █   ███   ████   █   █
█   █  █   █  █   █  █  █
█ █ █  █   █  ████   ███
██ ██  █   █  █  █   █  █
█   █   ███   █   █  █   █
`,
  },
  done: {
    title: "Job's done",
    art: `
  ███   ███   ████   █   ████
   █   █   █  █   █  █  █
   █   █   █  ████       ███
█  █   █   █  █   █         █
 ██     ███   ████      ████

████    ███   █   █  █████
█   █  █   █  ██  █  █
█   █  █   █  █ █ █  ████
█   █  █   █  █  ██  █
████    ███   █   █  █████
`,
  },
  stopped: {
    title: 'Peon needs help',
    art: `
█   █  █████  █████  ████
██  █  █      █      █   █
█ █ █  ████   ████   █   █
█  ██  █      █      █   █
█   █  █████  █████  ████

█   █  █████  █      ████
█   █  █      █      █   █
█████  ████   █      ████
█   █  █      █      █
█   █  █████  █████  █
`,
  },
};

const input = JSON.parse(await text(process.stdin));
const report = String(input.last_assistant_message ?? '').trimStart();

const banner =
  process.argv[2] === 'start'
    ? banners.start
    : report.startsWith('**Done:**')
      ? banners.done
      : banners.stopped;

console.log(JSON.stringify({ systemMessage: banner.art }));

if (process.platform === 'darwin') {
  const script = `display notification "${banner.title}" with title "UX Hound"`;
  execFile('osascript', ['-e', script], () => {});
}
