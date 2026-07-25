import fs from "node:fs";
import os from "node:os";
import path from "node:path";

export interface ClaudeExecutableResolution {
  path?: string;
  configuredPath?: string;
  source: "configured" | "path" | "standard-location" | "missing";
}

function expandPath(value: string, homedir: string): string {
  const trimmed = value.trim();
  if (trimmed === "~") return homedir;
  if (trimmed.startsWith("~/")) return path.join(homedir, trimmed.slice(2));
  return path.resolve(trimmed);
}

export function isExecutableFile(
  filePath: string,
  platform = process.platform,
): boolean {
  try {
    if (!fs.statSync(filePath).isFile()) return false;
    fs.accessSync(
      filePath,
      platform === "win32" ? fs.constants.F_OK : fs.constants.X_OK,
    );
    return true;
  } catch {
    return false;
  }
}

function pathCandidates(
  env: Readonly<Record<string, string | undefined>>,
  platform: NodeJS.Platform,
): string[] {
  const names = platform === "win32"
    ? ["claude.exe", "claude.cmd", "claude"]
    : ["claude"];
  return (env.PATH ?? "")
    .split(path.delimiter)
    .filter(Boolean)
    .flatMap((directory) => names.map((name) => path.join(directory, name)));
}

function standardCandidates(
  homedir: string,
  platform: NodeJS.Platform,
): string[] {
  if (platform === "win32") {
    return [
      path.join(homedir, ".local", "bin", "claude.exe"),
      path.join(homedir, ".claude", "local", "claude.exe"),
    ];
  }
  return [
    path.join(homedir, ".local", "bin", "claude"),
    path.join(homedir, ".claude", "local", "claude"),
    "/opt/homebrew/bin/claude",
    "/usr/local/bin/claude",
    "/usr/bin/claude",
  ];
}

export function resolveClaudeExecutable(
  env: Readonly<Record<string, string | undefined>> = process.env,
  options: {
    platform?: NodeJS.Platform;
    homedir?: string;
  } = {},
): ClaudeExecutableResolution {
  const platform = options.platform ?? process.platform;
  const homedir = options.homedir ?? env.HOME ?? os.homedir();
  const configured = env.WECHAT2ALL_CLAUDE_EXECUTABLE?.trim();
  if (configured) {
    const configuredPath = expandPath(configured, homedir);
    return {
      ...(isExecutableFile(configuredPath, platform)
        ? { path: configuredPath }
        : {}),
      configuredPath,
      source: "configured",
    };
  }
  const fromPath = pathCandidates(env, platform)
    .find((candidate) => isExecutableFile(candidate, platform));
  if (fromPath) return { path: fromPath, source: "path" };
  const standard = standardCandidates(homedir, platform)
    .find((candidate) => isExecutableFile(candidate, platform));
  return standard
    ? { path: standard, source: "standard-location" }
    : { source: "missing" };
}
