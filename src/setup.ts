import { spawn, type ChildProcess } from "node:child_process";
import fs from "node:fs/promises";

import type {
  RouteSetupCheckSnapshotV1,
  RouteSetupCheckV1,
} from "./host.js";
import { claudeRouteConfigFromEnv } from "./config.js";
import { isExecutableFile, resolveClaudeExecutable } from "./executable.js";

async function directoryStatus(directory: string | undefined): Promise<boolean> {
  if (!directory) return false;
  try {
    return (await fs.stat(directory)).isDirectory();
  } catch {
    return false;
  }
}

async function executableVersion(
  executable: string,
  register: (child: ChildProcess | null) => void,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = spawn(executable, ["--version"], {
      stdio: ["ignore", "pipe", "pipe"],
      windowsHide: true,
    });
    register(child);
    let output = "";
    const append = (chunk: Buffer) => {
      if (output.length < 8_192) output += chunk.toString("utf8");
    };
    child.stdout.on("data", append);
    child.stderr.on("data", append);
    const timeout = setTimeout(() => {
      child.kill("SIGKILL");
      reject(new Error("Claude Code version check timed out."));
    }, 5_000);
    timeout.unref?.();
    child.once("error", (error) => {
      clearTimeout(timeout);
      reject(error);
    });
    child.once("close", (code) => {
      clearTimeout(timeout);
      register(null);
      if (code === 0) resolve(output.trim().split(/\r?\n/, 1)[0] || "version available");
      else reject(new Error(output.trim() || `Claude Code exited with ${code ?? "unknown"}.`));
    });
  });
}

export interface ClaudeSetupController extends RouteSetupCheckV1 {
  stop(): void;
}

export function createClaudeSetupController(
  env: Readonly<Record<string, string | undefined>>,
  stateDir: string,
): ClaudeSetupController {
  let child: ChildProcess | null = null;
  let snapshot: RouteSetupCheckSnapshotV1 = {
    status: "idle",
    checkedAt: null,
    items: [],
    exitCode: null,
    error: null,
  };

  return {
    snapshot() {
      return {
        ...snapshot,
        items: snapshot.items.map((item) => ({ ...item })),
      };
    },
    async refresh() {
      snapshot = { ...snapshot, status: "checking", error: null };
      try {
        const config = claudeRouteConfigFromEnv({
          stateDir,
          env: env as NodeJS.ProcessEnv,
        });
        const items: RouteSetupCheckSnapshotV1["items"] = [];
        items.push(await directoryStatus(config.workdir)
          ? {
              status: "pass",
              message: `Workspace is available: ${config.workdir}`,
              section: "Workspace",
            }
          : {
              status: "missing",
              message: config.workdir
                ? `Workspace does not exist or is not a directory: ${config.workdir}`
                : "Set WECHAT2ALL_CLAUDE_WORKDIR to a local workspace or Obsidian vault.",
              section: "Workspace",
            });
        items.push(config.apiKeyConfigured || config.allowCliAuth
          ? {
              status: "pass",
              message: config.apiKeyConfigured
                ? "ANTHROPIC_API_KEY is configured."
                : "Claude Code account authentication is explicitly enabled.",
              section: "Authentication",
            }
          : {
              status: "missing",
              message:
                "Set ANTHROPIC_API_KEY, or explicitly enable WECHAT2ALL_CLAUDE_ALLOW_CLI_AUTH=1.",
              section: "Authentication",
            });

        const resolution = resolveClaudeExecutable(env);
        const executable = resolution.path;
        if (!executable || !isExecutableFile(executable)) {
          items.push({
            status: "missing",
            message: resolution.configuredPath
              ? `Configured Claude Code executable is unavailable: ${resolution.configuredPath}`
              : "Install Claude Code, or set WECHAT2ALL_CLAUDE_EXECUTABLE to its executable.",
            section: "Claude Code",
          });
        } else {
          try {
            const version = await executableVersion(executable, (next) => {
              child = next;
            });
            items.push({
              status: "pass",
              message: `Claude Code is available: ${version} (${executable})`,
              section: "Claude Code",
            });
          } catch (error) {
            items.push({
              status: "missing",
              message: `Claude Code could not run: ${
                error instanceof Error ? error.message : String(error)
              }`,
              section: "Claude Code",
            });
          }
        }

        const missing = items.some((item) => item.status === "missing");
        snapshot = {
          status: "ready",
          checkedAt: new Date().toISOString(),
          items,
          exitCode: missing ? 1 : 0,
          error: null,
        };
      } catch (error) {
        snapshot = {
          status: "error",
          checkedAt: new Date().toISOString(),
          items: [],
          exitCode: 1,
          error: error instanceof Error ? error.message : String(error),
        };
      }
      return this.snapshot();
    },
    stop() {
      child?.kill("SIGTERM");
      child = null;
    },
  };
}
