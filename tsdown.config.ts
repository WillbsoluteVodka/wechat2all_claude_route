import { defineConfig } from "tsdown";

export default defineConfig({
  entry: ["src/index.ts"],
  format: ["esm"],
  dts: true,
  sourcemap: false,
  clean: true,
  target: "node20",
  deps: {
    alwaysBundle: [
      "@anthropic-ai/claude-agent-sdk",
      /^zod(?:\/|$)/,
    ],
    onlyBundle: [
      "@anthropic-ai/claude-agent-sdk",
      /^zod(?:\/|$)/,
    ],
  },
});
