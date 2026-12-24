import js from "@eslint/js";
import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import prettier from "eslint-config-prettier/flat";

const mockBanMessage =
  "Mocks are forbidden in tests. Prefer real dependencies or dependency injection.";

const eslintConfig = defineConfig([
  js.configs.recommended,
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      "@typescript-eslint/no-unused-vars": "error",
      "@typescript-eslint/no-unused-expressions": "error",
    },
  },
  {
    files: ["**/*.test.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "bun:test",
              importNames: ["mock", "spyOn", "jest", "vi"],
              message: mockBanMessage,
            },
          ],
        },
      ],
      "no-restricted-syntax": [
        "error",
        {
          selector: "CallExpression[callee.name='mock']",
          message: mockBanMessage,
        },
        {
          selector: "MemberExpression[object.name='mock']",
          message: mockBanMessage,
        },
        {
          selector: "CallExpression[callee.name='spyOn']",
          message: mockBanMessage,
        },
        {
          selector: "MemberExpression[object.name='jest']",
          message: mockBanMessage,
        },
        {
          selector: "MemberExpression[object.name='vi']",
          message: mockBanMessage,
        },
      ],
    },
  },
  prettier,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
