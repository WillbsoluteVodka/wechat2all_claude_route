import assert from "node:assert/strict";
import test from "node:test";

import { claudeRouteConfigExtension } from "../src/config-extension.js";

test("Claude config extension masks secrets and preserves legacy env names", () => {
  const snapshot = claudeRouteConfigExtension.snapshot({
    ANTHROPIC_API_KEY: "sk-ant-example-1234",
    WECHAT2ALL_CLAUDE_VAULT: "/tmp/vault",
    WECHAT2ALL_CLAUDE_LANGUAGE: "en",
    WECHAT2ALL_CLAUDE_ALLOW_CLI_AUTH: "1",
  }) as {
    apiKey: { configured: boolean; masked: string | null };
    workdir: string | null;
    language: string;
    allowCliAuth: boolean;
  };
  assert.deepEqual(snapshot.apiKey, {
    configured: true,
    masked: "sk-...1234",
  });
  assert.equal(snapshot.workdir, "/tmp/vault");
  assert.equal(snapshot.language, "en");
  assert.equal(snapshot.allowCliAuth, true);
});

test("Claude config extension validates and maps its complete route-owned schema", () => {
  assert.deepEqual(claudeRouteConfigExtension.parsePatch({
    apiKey: "sk-ant-test",
    workdir: "/tmp/project",
    language: "zh",
    sessionWindowMinutes: 20,
    maxMediaMb: 25,
    maxTurns: 8,
    maxBudgetUsd: 0.5,
    timeoutMs: 90_000,
    allowCliAuth: false,
    executable: "/usr/local/bin/claude",
  }), {
    apiKey: "sk-ant-test",
    workdir: "/tmp/project",
    promptFile: undefined,
    model: undefined,
    language: "zh",
    sessionWindowMinutes: "20",
    maxMediaMb: "25",
    maxTurns: "8",
    maxBudgetUsd: "0.5",
    timeoutMs: "90000",
    allowCliAuth: "0",
    executable: "/usr/local/bin/claude",
  });
  assert.throws(
    () => claudeRouteConfigExtension.parsePatch({ language: "fr" }),
    /must be one of/,
  );
  assert.throws(
    () => claudeRouteConfigExtension.parsePatch({ unknown: true }),
    /unsupported field/,
  );
});
