import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";

import { routePackage } from "../src/package.js";

test("Claude static manifest matches its executable protocol export", async () => {
  const raw = await fs.readFile(new URL("../weconnect.route.json", import.meta.url), "utf-8");
  assert.deepEqual(JSON.parse(raw), routePackage.manifest);
  assert.equal(routePackage.protocol, "weconnect.route");
  assert.equal(routePackage.protocolVersion, 1);
});

test("package owns config, setup and lifecycle without declaring itself built-in", async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "weconnect-claude-package-"));
  const workdir = path.join(root, "workspace");
  const storageDir = path.join(root, "state");
  const executable = path.join(root, "claude");
  await fs.mkdir(workdir);
  await fs.writeFile(executable, "#!/bin/sh\necho '2.1.210 (Claude Code)'\n");
  await fs.chmod(executable, 0o755);
  const instance = routePackage.create({
    profileId: "test",
    storageDir,
    env: {
      ANTHROPIC_API_KEY: "sk-ant-test",
      WECHAT2ALL_CLAUDE_WORKDIR: workdir,
      WECHAT2ALL_CLAUDE_EXECUTABLE: executable,
    },
    logger: { debug() {}, info() {}, warn() {}, error() {} },
  });

  assert.equal(instance.config?.key, "claude");
  const controls = instance.dashboard?.management?.configControls ?? [];
  assert.deepEqual(
    controls.map((control) => [
      control.field,
      control.kind ?? (control.values ? "select" : "text"),
    ]),
    [
      ["apiKey", "secret"],
      ["workdir", "text"],
      ["language", "select"],
      ["model", "text"],
      ["executable", "text"],
      ["promptFile", "text"],
      ["sessionWindowMinutes", "number"],
      ["maxMediaMb", "number"],
      ["maxTurns", "number"],
      ["maxBudgetUsd", "number"],
      ["timeoutMs", "number"],
    ],
  );
  assert.equal(
    controls.find((control) => control.field === "apiKey")?.clearable,
    true,
  );
  assert.equal(instance.dashboard?.agent?.status, "configured");
  assert.equal(instance.setupCheck?.snapshot().status, "idle");
  assert.equal(instance.route.metadata?.community, true);
  assert.notEqual(instance.route.metadata?.builtIn, true);
  await instance.lifecycle?.start?.();
  assert.equal(instance.setupCheck?.snapshot().status, "ready");
  assert.equal(instance.setupCheck?.snapshot().exitCode, 0);
  await instance.lifecycle?.stop?.();
});

test("dashboard stays needs-config until both API key and workspace are set", () => {
  const baseContext = {
    profileId: "test",
    storageDir: path.join(os.tmpdir(), "weconnect-claude-dashboard"),
    logger: { debug() {}, info() {}, warn() {}, error() {} },
  };

  const withoutKey = routePackage.create({
    ...baseContext,
    env: { WECHAT2ALL_CLAUDE_WORKDIR: "/tmp/project" },
  });
  assert.equal(withoutKey.dashboard?.agent?.status, "needs-config");
  withoutKey.lifecycle?.stop?.();

  const withoutWorkspace = routePackage.create({
    ...baseContext,
    env: { ANTHROPIC_API_KEY: "sk-ant-test" },
  });
  assert.equal(withoutWorkspace.dashboard?.agent?.status, "needs-config");
  withoutWorkspace.lifecycle?.stop?.();
});
