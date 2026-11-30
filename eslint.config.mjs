import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Isolated E2E server build and generated Prisma client.
    ".next-e2e/**",
    "src/generated/**",
    // The pitch-deck generator: a standalone Node script, not app code.
    "deck/**",
  ]),
]);

export default eslintConfig;
