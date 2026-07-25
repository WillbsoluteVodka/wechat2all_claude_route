import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";

import { claudeRouteConfigFromEnv } from "../src/config.js";
import { loadClaudeSystemPrompt } from "../src/prompt.js";

test("the route loads prompts inside workspace or private route storage", async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "wechat2all-claude-prompt-"));
  const stateDir = path.join(root, "state");
  const workdir = path.join(root, "workspace");
  await fs.mkdir(stateDir);
  await fs.mkdir(workdir);

  const statePrompt = path.join(stateDir, "prompts", "custom.md");
  await fs.mkdir(path.dirname(statePrompt));
  const stateConfig = claudeRouteConfigFromEnv({
    stateDir,
    env: {
      WECHAT2ALL_CLAUDE_WORKDIR: workdir,
      WECHAT2ALL_CLAUDE_PROMPT_FILE: statePrompt,
    },
  });
  const generated = await loadClaudeSystemPrompt(stateConfig);
  assert.match(generated, /本地个人助理/);
  assert.doesNotMatch(generated, new RegExp(stateDir.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  assert.equal((await fs.stat(statePrompt)).isFile(), true);

  const workspacePrompt = path.join(workdir, "config", "prompt.md");
  await fs.mkdir(path.dirname(workspacePrompt), { recursive: true });
  await fs.writeFile(workspacePrompt, "workspace standing prompt\n");
  const workspaceConfig = claudeRouteConfigFromEnv({
    stateDir,
    env: {
      WECHAT2ALL_CLAUDE_WORKDIR: workdir,
      WECHAT2ALL_CLAUDE_PROMPT_FILE: workspacePrompt,
    },
  });
  assert.match(
    await loadClaudeSystemPrompt(workspaceConfig),
    /^workspace standing prompt/,
  );

  const missingParentConfig = claudeRouteConfigFromEnv({
    stateDir,
    env: {
      WECHAT2ALL_CLAUDE_WORKDIR: workdir,
      WECHAT2ALL_CLAUDE_PROMPT_FILE: path.join(stateDir, "missing", "prompt.md"),
    },
  });
  await assert.rejects(
    loadClaudeSystemPrompt(missingParentConfig),
    /prompt directory must already exist/,
  );
});

test("the route rejects prompt symlinks and symlinked parents that escape allowed roots", async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "wechat2all-claude-prompt-link-"));
  const stateDir = path.join(root, "state");
  const workdir = path.join(root, "workspace");
  const outside = path.join(root, "outside");
  await fs.mkdir(stateDir);
  await fs.mkdir(workdir);
  await fs.mkdir(outside);

  const outsidePrompt = path.join(outside, "prompt.md");
  await fs.writeFile(outsidePrompt, "outside secret\n");
  const promptSymlink = path.join(stateDir, "prompt.md");
  await fs.symlink(outsidePrompt, promptSymlink);
  const symlinkConfig = claudeRouteConfigFromEnv({
    stateDir,
    env: {
      WECHAT2ALL_CLAUDE_WORKDIR: workdir,
      WECHAT2ALL_CLAUDE_PROMPT_FILE: promptSymlink,
    },
  });
  await assert.rejects(
    loadClaudeSystemPrompt(symlinkConfig),
    /cannot be a symbolic link/,
  );

  const linkedParent = path.join(stateDir, "linked");
  await fs.symlink(outside, linkedParent);
  const parentConfig = claudeRouteConfigFromEnv({
    stateDir,
    env: {
      WECHAT2ALL_CLAUDE_WORKDIR: workdir,
      WECHAT2ALL_CLAUDE_PROMPT_FILE: path.join(linkedParent, "new-prompt.md"),
    },
  });
  await assert.rejects(
    loadClaudeSystemPrompt(parentConfig),
    /resolves outside the configured workspace or route storage/,
  );
});
