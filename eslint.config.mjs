import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      // Allow `const { secret, ...rest } = obj` to leave a field out.
      "@typescript-eslint/no-unused-vars": [
        "warn",
        { ignoreRestSiblings: true },
      ],
    },
  },
  // Code copied from the shadcn/ui and ai-elements registries. These React
  // Compiler rules flag patterns the registries use on purpose, and the
  // compiler is not enabled here. Rewriting the files would make registry
  // updates harder, so the rules are off for them and stay on for our code.
  {
    files: [
      "components/ai-elements/**/*.{ts,tsx}",
      "components/ui/**/*.{ts,tsx}",
      "hooks/use-mobile.ts",
    ],
    rules: {
      "react-hooks/immutability": "off",
      "react-hooks/refs": "off",
      "react-hooks/set-state-in-effect": "off",
      "react-hooks/static-components": "off",
    },
  },
  // These images are data URLs, blob URLs or remote SVG logos, which
  // next/image does not optimize.
  {
    files: ["components/ai-elements/**/*.tsx"],
    rules: { "@next/next/no-img-element": "off" },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Example code shipped with agent skills, not part of the app.
    ".agents/**",
  ]),
]);

export default eslintConfig;
