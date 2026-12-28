import { expect, test } from "vitest";
import { fail, ok, type Result } from "./index.ts";

type TooSmall = { minimumPx: number };

function checkWidth(widthPx: number): Result<number, TooSmall> {
  return widthPx < 10 ? fail({ minimumPx: 10 }) : ok(widthPx);
}

// Reading `value` and `error` here only compiles if checking `ok` narrows the type.
function describeWidth(result: Result<number, TooSmall>): string {
  return result.ok
    ? `${result.value.toFixed(1)}px`
    : `below ${result.error.minimumPx}px`;
}

test("a success carries its value", () => {
  expect(checkWidth(24)).toStrictEqual({ ok: true, value: 24 });
});

test("a failure carries its error", () => {
  expect(checkWidth(4)).toStrictEqual({ ok: false, error: { minimumPx: 10 } });
});

test("checking ok gives access to the value or the error", () => {
  expect(describeWidth(checkWidth(24))).toBe("24.0px");
  expect(describeWidth(checkWidth(4))).toBe("below 10px");
});
