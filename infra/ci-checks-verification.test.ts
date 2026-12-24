import { describe, expect, mock, test } from "bun:test";

const unusedVariable = "should-fail-eslint";

describe("CI checks verification", () => {
  test("uses a mock that ESLint must reject", () => {
    const fakeFn = mock(() => 42);
    expect(fakeFn()).toBe(42);
  });

  test("contains an expect that is never executed", () => {
    const shouldRun = false;
    if (shouldRun) {
      expect(true).toBe(true);
    }
  });
});
