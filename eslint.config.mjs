// @ts-check Let TS check this config file

import zotero from "@zotero-plugin/eslint-config";
import globals from "globals";

export default zotero({
  overrides: [
    {
      files: ["**/*.ts"],
      rules: {
        // We disable this rule here because the template
        // contains some unused examples and variables
        "@typescript-eslint/no-unused-vars": "off",
      },
    },
    {
      files: ["scripts/**/*.{js,mjs,cjs}", "test/**/*.cjs"],
      languageOptions: {
        globals: {
          ...globals.node,
        },
      },
    },
    {
      files: [
        "src/hooks.ts",
        "src/modules/preferenceScript.ts",
        "src/modules/semanticIndexColumn.ts",
      ],
      rules: {
        "@typescript-eslint/no-require-imports": "off",
      },
    },
  ],
});
