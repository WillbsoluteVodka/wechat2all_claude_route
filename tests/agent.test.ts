import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";

import {
  ClaudeAgentSdkRunner,
  claudeSdkEnvironment,
} from "../src/agent.js";
import type { ClaudeRouteConfig } from "../src/types.js";

function config(overrides: Partial<ClaudeRouteConfig> = {}): ClaudeRouteConfig {
  return {
    promptFile: path.join(os.tmpdir(), "wechat2all-claude-prompt.md"),
    allowedPromptRoots: [os.tmpdir()],
    language: "zh",
    sessionWindowMs: 15 * 60_000,
    maxMediaBytes: 50 * 1024 * 1024,
    maxTurns: 40,
    maxBudgetUsd: 1,
    timeoutMs: 60_000,
    apiKeyConfigured: false,
    ...overrides,
  };
}

test("Claude Agent SDK availability reports missing workspace and authentication", async () => {
  const noWorkspace = new ClaudeAgentSdkRunner(config());
  assert.match((await noWorkspace.availability()).reason ?? "", /WORKDIR/);

  const workdir = await fs.mkdtemp(path.join(os.tmpdir(), "wechat2all-claude-agent-"));
  const executable = path.join(workdir, "claude");
  await fs.writeFile(executable, "#!/bin/sh\nexit 0\n");
  await fs.chmod(executable, 0o755);
  const noExecutable = new ClaudeAgentSdkRunner(config({
    workdir,
    apiKeyConfigured: true,
  }));
  assert.match((await noExecutable.availability()).reason ?? "", /executable/);

  const noAuth = new ClaudeAgentSdkRunner(config({ workdir, claudeExecutable: executable }));
  assert.match((await noAuth.availability()).reason ?? "", /ANTHROPIC_API_KEY/);

  const apiKey = new ClaudeAgentSdkRunner(config({
    workdir,
    apiKeyConfigured: true,
    claudeExecutable: executable,
  }));
  assert.deepEqual(await apiKey.availability(), { available: true });

  apiKey.close();
  assert.match((await apiKey.availability()).reason ?? "", /stopping/);
});

test("Claude Agent SDK never grants the prompt parent as an additional directory", async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "wechat2all-claude-sdk-options-"));
  const workdir = path.join(root, "workspace");
  const stateDir = path.join(root, "route-state");
  const executable = path.join(root, "claude");
  await fs.mkdir(workdir);
  await fs.mkdir(stateDir);
  await fs.writeFile(executable, "#!/bin/sh\nexit 0\n");
  await fs.chmod(executable, 0o755);

  let captured: Record<string, unknown> | undefined;
  const fakeQuery = ((request: { options: Record<string, unknown> }) => {
    captured = request.options;
    return (async function* () {
      yield {
        type: "result",
        subtype: "success",
        result: "ok",
        session_id: "session",
      };
    })();
  }) as never;
  const runner = new ClaudeAgentSdkRunner(config({
    workdir,
    promptFile: path.join(stateDir, "prompt.md"),
    allowedPromptRoots: [stateDir, workdir],
    apiKeyConfigured: true,
    claudeExecutable: executable,
  }), { query: fakeQuery });

  await runner.run({
    prompt: "hello",
    systemPrompt: "system",
    config: config({
      workdir,
      promptFile: path.join(stateDir, "prompt.md"),
      allowedPromptRoots: [stateDir, workdir],
      apiKeyConfigured: true,
      claudeExecutable: executable,
    }),
  });

  assert.ok(captured);
  assert.equal(Object.hasOwn(captured, "additionalDirectories"), false);
  assert.equal(captured.cwd, workdir);
});

test("SDK launch environment applies the secret allowlist at the final boundary", () => {
  const sentinel = "sdk-secret-sentinel";
  const environment = claudeSdkEnvironment(config({
    runtimeEnv: {
      ANTHROPIC_API_KEY: "sk-ant-test",
      HOME: "/Users/test",
      PATH: "/usr/bin:/bin",
      HTTPS_PROXY: "http://proxy.example",
      GIT_AUTHOR_EMAIL: "test@example.com",
      WECHAT2ALL_LLM_API_KEY: sentinel,
      OPENAI_API_KEY: sentinel,
      GH_TOKEN: sentinel,
      NODE_OPTIONS: `--require=${sentinel}`,
      SENTINEL_SECRET: sentinel,
    },
  }));

  assert.deepEqual(environment, {
    ANTHROPIC_API_KEY: "sk-ant-test",
    HOME: "/Users/test",
    PATH: "/usr/bin:/bin",
    HTTPS_PROXY: "http://proxy.example",
    GIT_AUTHOR_EMAIL: "test@example.com",
    CLAUDE_AGENT_SDK_CLIENT_APP: "wechat2all-claude-route",
  });
  assert.equal(Object.values(environment).includes(sentinel), false);
});
