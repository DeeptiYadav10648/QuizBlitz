import globals from "globals";

export default [
  { ignores: ["**/dist/**", "**/coverage/**"] },
  {
    files: ["server/**/*.js", "client/**/*.{js,jsx}"],
    languageOptions: {
      parserOptions: { ecmaFeatures: { jsx: true } },
      globals: globals.node,
    },
    rules: {
      "no-dupe-keys": "error",
      "no-undef": "error",
      "no-unreachable": "error",
    },
  },
  {
    files: ["client/src/**/*.{js,jsx}"],
    languageOptions: { globals: globals.browser },
  },
];
