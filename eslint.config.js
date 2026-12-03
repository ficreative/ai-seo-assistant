import js from "@eslint/js";
import globals from "globals";

export default [
  {
    ignores: [
      "build/**",
      "node_modules/**",
      ".react-router/**",
      ".shopify/**",
      "coverage/**",
      "prisma/migrations/**",
    ],
  },
  { linterOptions: { reportUnusedDisableDirectives: false } },
  js.configs.recommended,
  {
    files: ["**/*.{js,jsx,mjs}"],
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      parserOptions: { ecmaFeatures: { jsx: true } },
      globals: {
        ...globals.browser,
        ...globals.node,
      },
    },
    rules: {
      "no-empty": ["error", { allowEmptyCatch: true }],
      // JSX usage is not visible to the core rule. We will enable the React-aware
      // equivalent when the legacy unused imports have been cleaned up.
      "no-unused-vars": "off",
    },
  },
];
