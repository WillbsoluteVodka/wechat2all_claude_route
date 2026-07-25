import assert from "node:assert/strict";
import os from "node:os";
import path from "node:path";
import test from "node:test";

import {
  claudeChildEnvFromHost,
  claudeRouteConfigFromEnv,
} from "../src/config.js";

test("claudeRouteConfigFromEnv applies safe defaults and aliases", () => {
  const config = claudeRouteConfigFromEnv({
    stateDir: "/tmp/claude-state",
    env: {
      ANTHROPIC_API_KEY: "sk-ant-test",
      WECHAT2ALL_CLAUDE_VAULT: "~/Notes",
      WECHAT2ALL_CLAUDE_LANGUAGE: "en",
      WECHAT2ALL_CLAUDE_SESSION_WINDOW_MINUTES: "30",
      WECHAT2ALL_CLAUDE_MAX_MEDIA_MB: "12",
      WECHAT2ALL_CLAUDE_MAX_TURNS: "8",
      WECHAT2ALL_CLAUDE_MAX_BUDGET_USD: "0.5",
      WECHAT2ALL_CLAUDE_TIMEOUT_MS: "90000",
    },
  });

  assert.equal(config.workdir, path.join(os.homedir(), "Notes"));
  assert.equal(config.language, "en");
  assert.equal(config.sessionWindowMs, 30 * 60_000);
  assert.equal(config.maxMediaBytes, 12 * 1024 * 1024);
  assert.equal(config.maxTurns, 8);
  assert.equal(config.maxBudgetUsd, 0.5);
  assert.equal(config.timeoutMs, 90_000);
  assert.equal(config.apiKeyConfigured, true);
});

test("a zero Claude session window disables session resume", () => {
  const config = claudeRouteConfigFromEnv({
    stateDir: "/tmp/claude-state",
    env: {
      WECHAT2ALL_CLAUDE_SESSION_WINDOW_MINUTES: "0",
    },
  });

  assert.equal(config.sessionWindowMs, 0);
});

test("custom prompt files must stay inside the workspace or route storage", () => {
  const stateDir = "/tmp/claude-state";
  const workdir = "/tmp/claude-workspace";

  const workspacePrompt = claudeRouteConfigFromEnv({
    stateDir,
    env: {
      WECHAT2ALL_CLAUDE_WORKDIR: workdir,
      WECHAT2ALL_CLAUDE_PROMPT_FILE: path.join(workdir, "config", "prompt.md"),
    },
  });
  assert.equal(
    workspacePrompt.promptFile,
    path.join(workdir, "config", "prompt.md"),
  );

  const storagePrompt = claudeRouteConfigFromEnv({
    stateDir,
    env: {
      WECHAT2ALL_CLAUDE_WORKDIR: workdir,
      WECHAT2ALL_CLAUDE_PROMPT_FILE: path.join(stateDir, "prompts", "custom.md"),
    },
  });
  assert.equal(
    storagePrompt.promptFile,
    path.join(stateDir, "prompts", "custom.md"),
  );

  assert.throws(
    () => claudeRouteConfigFromEnv({
      stateDir,
      env: {
        WECHAT2ALL_CLAUDE_WORKDIR: workdir,
        WECHAT2ALL_CLAUDE_PROMPT_FILE: "/tmp/unrelated/prompt.md",
      },
    }),
    /must be inside the configured workspace or the Claude route storage/,
  );
  assert.throws(
    () => claudeRouteConfigFromEnv({
      stateDir,
      env: {
        WECHAT2ALL_CLAUDE_WORKDIR: workdir,
        WECHAT2ALL_CLAUDE_PROMPT_FILE: `${workdir}-sibling/prompt.md`,
      },
    }),
    /must be inside the configured workspace or the Claude route storage/,
  );
});

test("Claude child environment keeps only explicit Claude and process prerequisites", () => {
  const sentinel = "must-not-cross-the-route-boundary";
  const childEnv = claudeChildEnvFromHost({
    ANTHROPIC_API_KEY: "sk-ant-test",
    HOME: "/Users/test",
    PATH: "/usr/bin:/bin",
    LANG: "zh_CN.UTF-8",
    LC_CTYPE: "UTF-8",
    TMPDIR: "/tmp",
    HTTPS_PROXY: "http://proxy.example",
    no_proxy: "localhost",
    GIT_SSH_COMMAND: "ssh -i ~/.ssh/test",
    SSH_AUTH_SOCK: "/tmp/ssh-agent.sock",
    WECHAT2ALL_LLM_API_KEY: sentinel,
    WECHAT2ALL_MEM0_API_KEY: sentinel,
    OPENAI_API_KEY: sentinel,
    GH_TOKEN: sentinel,
    AWS_SECRET_ACCESS_KEY: sentinel,
    NODE_OPTIONS: `--require=${sentinel}`,
    BASH_ENV: sentinel,
    SENTINEL_SECRET: sentinel,
  });

  assert.deepEqual(childEnv, {
    ANTHROPIC_API_KEY: "sk-ant-test",
    HOME: "/Users/test",
    PATH: "/usr/bin:/bin",
    TMPDIR: "/tmp",
    LANG: "zh_CN.UTF-8",
    LC_CTYPE: "UTF-8",
    HTTPS_PROXY: "http://proxy.example",
    no_proxy: "localhost",
    GIT_SSH_COMMAND: "ssh -i ~/.ssh/test",
    SSH_AUTH_SOCK: "/tmp/ssh-agent.sock",
  });
  assert.equal(Object.values(childEnv).includes(sentinel), false);
});

test("route config never retains unrelated host secrets", () => {
  const sentinel = "host-secret-sentinel";
  const config = claudeRouteConfigFromEnv({
    stateDir: "/tmp/claude-state",
    env: {
      ANTHROPIC_API_KEY: "sk-ant-test",
      CLAUDE_CODE_OAUTH_TOKEN: sentinel,
      PATH: "/usr/bin",
      WECHAT2ALL_LLM_API_KEY: sentinel,
      OPENAI_API_KEY: sentinel,
      SENTINEL_SECRET: sentinel,
    },
  });

  assert.deepEqual(config.runtimeEnv, {
    ANTHROPIC_API_KEY: "sk-ant-test",
    PATH: "/usr/bin",
  });
  assert.equal(Object.values(config.runtimeEnv ?? {}).includes(sentinel), false);
});
