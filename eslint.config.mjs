import { FlatCompat } from "@eslint/eslintrc";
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
];
export default config;
