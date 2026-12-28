import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";

// If one of these settings is lost, everything still looks green.
const readFromRoot = (name: string) =>
  readFileSync(join(import.meta.dirname, "..", name), "utf8");

test("pnpm check runs every check and stops at the first failure", () => {
  expect(readFromRoot("package.json")).toContain(
    '"check": "pnpm typecheck && pnpm lint && pnpm unused && pnpm format:check && pnpm test && pnpm test:guards"',
  );
});

test("pnpm lint runs Oxlint and the house rules", () => {
  expect(readFromRoot("package.json")).toContain(
    '"lint": "node tooling/lint.ts"',
  );
});

test("pnpm typecheck also checks each package with its own settings", () => {
  expect(readFromRoot("package.json")).toContain(
    '"typecheck": "tsc && pnpm --recursive exec tsc"',
  );
});

test("installing on an unsupported Node version fails", () => {
  expect(readFromRoot("pnpm-workspace.yaml")).toMatch(/^engineStrict: true$/m);
});
