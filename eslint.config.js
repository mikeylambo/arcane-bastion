import js from "@eslint/js";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["dist", "vendor", "node_modules"] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    rules: {
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }],
      "@typescript-eslint/no-non-null-assertion": "off",
      "no-constant-condition": ["error", { checkLoops: false }]
    }
  },
  {
    files: ["src/sim/**/*.ts", "src/data/**/*.ts"],
    rules: {
      "no-restricted-imports": ["error", { patterns: ["three", "**/render/**", "**/ui/**", "**/audio/**", "**/fx/**"] }],
      "no-restricted-globals": ["error", "window", "document", "performance"],
      "no-restricted-properties": ["error", { object: "Math", property: "random", message: "Use sim/rng.ts" }]
    }
  }
);
