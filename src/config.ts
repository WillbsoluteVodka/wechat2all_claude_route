import os from "node:os";
import path from "node:path";

import type { ClaudeRouteConfig, ClaudeRouteLanguage } from "./types.js";
import { resolveClaudeExecutable } from "./executable.js";

export interface ClaudeRouteEnvOptions {
  stateDir: string;
  env?: NodeJS.ProcessEnv;
}

const CLAUDE_CHILD_ENV_KEYS = [
  // Claude / Anthropic authentication and endpoint configuration.
  "ANTHROPIC_API_KEY",
  "ANTHROPIC_AUTH_TOKEN",
  "ANTHROPIC_BASE_URL",
  "ANTHROPIC_CUSTOM_HEADERS",
  "CLAUDE_CONFIG_DIR",
  "CLAUDE_SECURESTORAGE_CONFIG_DIR",
  "CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC",
  "DISABLE_TELEMETRY",
  "DISABLE_ERROR_REPORTING",
  // Minimum platform environment needed to launch Claude and its tools.
  "HOME",
  "USER",
  "LOGNAME",
  "USERPROFILE",
  "HOMEDRIVE",
  "HOMEPATH",
  "PATH",
  "PATHEXT",
  "SHELL",
  "SYSTEMROOT",
  "WINDIR",
  "COMSPEC",
  "APPDATA",
  "LOCALAPPDATA",
  "PROGRAMDATA",
  "XDG_CONFIG_HOME",
  "XDG_CACHE_HOME",
  "XDG_DATA_HOME",
  "XDG_STATE_HOME",
  "XDG_RUNTIME_DIR",
  "TMPDIR",
  "TMP",
  "TEMP",
  "LANG",
  "LANGUAGE",
  "TZ",
  "TERM",
  "COLORTERM",
  "LC_ALL",
  "LC_CTYPE",
  "LC_MESSAGES",
  "LC_COLLATE",
  "LC_NUMERIC",
  "LC_TIME",
  "LC_MONETARY",
  "LC_PAPER",
  "LC_NAME",
  "LC_ADDRESS",
  "LC_TELEPHONE",
  "LC_MEASUREMENT",
  "LC_IDENTIFICATION",
  "NO_COLOR",
  "FORCE_COLOR",
  // TLS and proxy settings required by controlled enterprise networks.
  "NODE_EXTRA_CA_CERTS",
  "SSL_CERT_FILE",
  "SSL_CERT_DIR",
  "HTTP_PROXY",
  "HTTPS_PROXY",
  "ALL_PROXY",
  "NO_PROXY",
  "http_proxy",
  "https_proxy",
  "all_proxy",
  "no_proxy",
  // Narrow Git/SSH configuration for the explicitly allowed Git tools.
  "GIT_AUTHOR_NAME",
  "GIT_AUTHOR_EMAIL",
  "GIT_COMMITTER_NAME",
  "GIT_COMMITTER_EMAIL",
  "GIT_CONFIG_GLOBAL",
  "GIT_CONFIG_SYSTEM",
  "GIT_CONFIG_NOSYSTEM",
  "GIT_SSH",
  "GIT_SSH_COMMAND",
  "GIT_ASKPASS",
  "GIT_TERMINAL_PROMPT",
  "SSH_AUTH_SOCK",
  "SSH_AGENT_PID",
  "SSH_ASKPASS",
  "SSH_ASKPASS_REQUIRE",
  "GPG_TTY",
  "GNUPGHOME",
] as const;

/**
 * Build the only environment that may cross from the WeConnect host into the
 * Claude process tree. Do not replace this with a spread of process.env or the
 * route host environment: those contain credentials owned by other routes.
 */
export function claudeChildEnvFromHost(
  env: Readonly<Record<string, string | undefined>>,
): NodeJS.ProcessEnv {
  const childEnv: NodeJS.ProcessEnv = {};
  for (const key of CLAUDE_CHILD_ENV_KEYS) {
    const value = env[key];
    if (value !== undefined) childEnv[key] = value;
  }
  return childEnv;
}

function positiveNumber(value: string | undefined, fallback: number): number {
  const parsed = value === undefined ? Number.NaN : Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function nonNegativeNumber(value: string | undefined, fallback: number): number {
  const parsed = value === undefined ? Number.NaN : Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
}

function positiveInteger(value: string | undefined, fallback: number): number {
  return Math.max(1, Math.floor(positiveNumber(value, fallback)));
}

function expandPath(value: string): string {
  const trimmed = value.trim();
  if (trimmed === "~") return os.homedir();
  if (trimmed.startsWith("~/")) return path.join(os.homedir(), trimmed.slice(2));
  return path.resolve(trimmed);
}

function isNestedPath(root: string, candidate: string): boolean {
  const relative = path.relative(path.resolve(root), path.resolve(candidate));
  return Boolean(relative)
    && relative !== ".."
    && !relative.startsWith(`..${path.sep}`)
    && !path.isAbsolute(relative);
}

function language(value: string | undefined): ClaudeRouteLanguage {
  return value?.trim().toLowerCase() === "en" ? "en" : "zh";
}

export function claudeRouteConfigFromEnv(
  opts: ClaudeRouteEnvOptions,
): ClaudeRouteConfig {
  const env = opts.env ?? process.env;
  const rawWorkdir = env.WECHAT2ALL_CLAUDE_WORKDIR ?? env.WECHAT2ALL_CLAUDE_VAULT;
  const rawPromptFile = env.WECHAT2ALL_CLAUDE_PROMPT_FILE;
  const model = env.WECHAT2ALL_CLAUDE_MODEL?.trim() || undefined;
  const executable = resolveClaudeExecutable(env);
  const stateDir = path.resolve(opts.stateDir);
  const workdir = rawWorkdir?.trim() ? expandPath(rawWorkdir) : undefined;
  const allowedPromptRoots = [...new Set([
    stateDir,
    ...(workdir ? [workdir] : []),
  ])];
  const promptFile = rawPromptFile?.trim()
    ? expandPath(rawPromptFile)
    : path.join(stateDir, "prompt.md");
  if (
    rawPromptFile?.trim()
    && !allowedPromptRoots.some((root) => isNestedPath(root, promptFile))
  ) {
    throw new Error(
      "WECHAT2ALL_CLAUDE_PROMPT_FILE must be inside the configured workspace "
      + "or the Claude route storage directory.",
    );
  }
  return {
    workdir,
    promptFile,
    allowedPromptRoots,
    model,
    language: language(env.WECHAT2ALL_CLAUDE_LANGUAGE),
    sessionWindowMs: nonNegativeNumber(
      env.WECHAT2ALL_CLAUDE_SESSION_WINDOW_MINUTES,
      15,
    ) * 60_000,
    maxMediaBytes: positiveNumber(env.WECHAT2ALL_CLAUDE_MAX_MEDIA_MB, 50) * 1024 * 1024,
    maxTurns: positiveInteger(env.WECHAT2ALL_CLAUDE_MAX_TURNS, 40),
    maxBudgetUsd: positiveNumber(env.WECHAT2ALL_CLAUDE_MAX_BUDGET_USD, 1),
    timeoutMs: positiveInteger(env.WECHAT2ALL_CLAUDE_TIMEOUT_MS, 10 * 60_000),
    apiKeyConfigured: Boolean(env.ANTHROPIC_API_KEY?.trim()),
    claudeExecutable: executable.path ?? executable.configuredPath,
    runtimeEnv: claudeChildEnvFromHost(env),
  };
}
