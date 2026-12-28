import { z } from "zod";

/** A file in a pull request, as GitHub describes it. */
export const ChangedFile = z.object({
  filename: z.string(),
  status: z.string(),
  previous_filename: z.string().optional(),
  changes: z.number(),
});
export type ChangedFile = z.infer<typeof ChangedFile>;

// Generated, or pages kept whole as test data, so their size says little.
const NOT_COUNTED = ["pnpm-lock.yaml", "packages/rules/clean-pages/"];

// Comments and code blocks, which may hold an old or an example section.
const HIDDEN = /<!--.*?(?:-->|$)|```.*?```|~~~.*?~~~/gs;
const START = /^ {0,3}#{1,6}\s+allowed paths:?\s*$/i;
// Any other heading, including one written as a line of text over dashes.
const END = /^ {0,3}(?:#{1,6}(?:\s|$)|-{2,}\s*$|=+\s*$)/;

function readAllowedPaths(issue: string): string[] {
  const lines = issue.replaceAll(HIDDEN, "").split(/\r?\n/);
  const start = lines.findIndex((line) => START.test(line));
  if (start === -1) return [];

  const section = lines.slice(start + 1);
  const end = section.findIndex((line) => END.test(line));
  return section
    .slice(0, end === -1 ? undefined : end)
    .flatMap((line) => [...line.matchAll(/`([^`]+)`/g)])
    .flatMap(([, path]) => path ?? []);
}

/** A path ending in a slash covers its folder. Any other must match exactly. */
function isCovered(file: string, paths: string[]): boolean {
  if (file.split("/").includes("..")) return false;
  return paths.some((path) =>
    path.endsWith("/") ? file.startsWith(path) : file === path,
  );
}

/** Says what is wrong if the files go beyond what the issue allows. */
export function findScopeProblem(
  issue: string,
  files: ChangedFile[],
): string | undefined {
  const allowed = readAllowedPaths(issue);
  if (allowed.length === 0) {
    return `The linked issue has no allowed paths, so nothing says what may change.
Ask for them to be added under an "Allowed paths" heading, in backticks.`;
  }

  // Moving a file changes the place it came from too.
  const touched = files.flatMap(({ filename, status, previous_filename }) =>
    status === "renamed" && previous_filename !== undefined
      ? [previous_filename, filename]
      : [filename],
  );
  const outside = touched.filter((file) => !isCovered(file, allowed));
  if (outside.length === 0) return undefined;

  // Quoted, so an odd file name can't start a line and pass for a command.
  return `These files are outside the linked issue's allowed paths:
${outside.map((file) => `  ${JSON.stringify(file)}`).join("\n")}
Take them out of this pull request, or ask for the issue to be changed and then
run this check again.`;
}

/** Counts added and removed lines, leaving out files whose size says little. */
export function countChangedLines(files: ChangedFile[]): number {
  return files
    .filter(({ filename }) => !isCovered(filename, NOT_COUNTED))
    .reduce((total, { changes }) => total + changes, 0);
}
