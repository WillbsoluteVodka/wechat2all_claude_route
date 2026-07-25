import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";

import { resolveClaudeExecutable } from "../src/executable.js";

test("Claude executable resolution prefers an explicit executable", async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "weconnect-claude-executable-"));
  const executable = path.join(root, "claude");
  await fs.writeFile(executable, "#!/bin/sh\nexit 0\n");
  await fs.chmod(executable, 0o755);
  assert.deepEqual(resolveClaudeExecutable({
    WECHAT2ALL_CLAUDE_EXECUTABLE: executable,
    PATH: "",
  }), {
    path: executable,
    configuredPath: executable,
    source: "configured",
  });
});

test("Claude executable resolution reports a configured missing path", () => {
  const missing = "/private/tmp/weconnect-missing-claude";
  assert.deepEqual(resolveClaudeExecutable({
    WECHAT2ALL_CLAUDE_EXECUTABLE: missing,
    PATH: "",
  }), {
    configuredPath: missing,
    source: "configured",
  });
});
