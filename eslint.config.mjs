import { FlatCompat } from "@eslint/eslintrc";
import { readFileSync } from "node:fs";
import designTokens from "./eslint/design-tokens.mjs";

const tokens = JSON.parse(readFileSync("design-system/tokens.json", "utf8"));
const colourTokens = Object.keys(tokens.color.dark).filter(
  (name) => !name.startsWith("$"),
);

const config = [
  {
    ignores: [
      ".next/**",
      "next-env.d.ts",
      "test-results/**",
      "lib/api/server-validator.cjs",
    ],
  },
  ...new FlatCompat().extends("next/core-web-vitals", "next/typescript"),
  {
    files: ["app/**/*.{ts,tsx}", "components/**/*.{ts,tsx}", "lib/**/*.ts"],
    ignores: ["lib/api/**"],
    plugins: { "design-tokens": designTokens },
    rules: {
      "design-tokens/no-raw-colour": ["error", { tokens: colourTokens }],
    },
  },
];
export default config;
