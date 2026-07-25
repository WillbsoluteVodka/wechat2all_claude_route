import type { RouteConfigExtensionV1 } from "./host.js";

export interface ClaudeRouteConfigSnapshot {
  apiKey: {
    configured: boolean;
    masked: string | null;
  };
  workdir: string | null;
  promptFile: string | null;
  model: string | null;
  language: "zh" | "en";
  sessionWindowMinutes: number;
  maxMediaMb: number;
  maxTurns: number;
  maxBudgetUsd: number;
  timeoutMs: number;
  allowCliAuth: boolean;
  executable: string | null;
}

const fields = {
  apiKey: "ANTHROPIC_API_KEY",
  workdir: "WECHAT2ALL_CLAUDE_WORKDIR",
  promptFile: "WECHAT2ALL_CLAUDE_PROMPT_FILE",
  model: "WECHAT2ALL_CLAUDE_MODEL",
  language: "WECHAT2ALL_CLAUDE_LANGUAGE",
  sessionWindowMinutes: "WECHAT2ALL_CLAUDE_SESSION_WINDOW_MINUTES",
  maxMediaMb: "WECHAT2ALL_CLAUDE_MAX_MEDIA_MB",
  maxTurns: "WECHAT2ALL_CLAUDE_MAX_TURNS",
  maxBudgetUsd: "WECHAT2ALL_CLAUDE_MAX_BUDGET_USD",
  timeoutMs: "WECHAT2ALL_CLAUDE_TIMEOUT_MS",
  allowCliAuth: "WECHAT2ALL_CLAUDE_ALLOW_CLI_AUTH",
  executable: "WECHAT2ALL_CLAUDE_EXECUTABLE",
} as const;

type ClaudeConfigField = keyof typeof fields;
type ParsedPatch = Partial<Record<ClaudeConfigField, string | null>>;

function objectValue(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("claude must be a JSON object.");
  }
  return value as Record<string, unknown>;
}

function optionalString(
  value: unknown,
  label: string,
  options: { secret?: boolean } = {},
): string | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) return null;
  if (typeof value !== "string") {
    throw new Error(`${label} must be a string or null.`);
  }
  const normalized = value.trim();
  if (!normalized) return options.secret ? undefined : null;
  if (normalized.length > 16_384 || /[\r\n\0]/.test(normalized)) {
    throw new Error(`${label} is invalid.`);
  }
  if (options.secret && /\s/.test(normalized)) {
    throw new Error(`${label} cannot contain whitespace.`);
  }
  return normalized;
}

function optionalNumber(
  value: unknown,
  label: string,
  limits: { min: number; max: number; integer?: boolean },
): string | null | undefined {
  if (value === undefined) return undefined;
  if (value === null || value === "") return null;
  const parsed = typeof value === "number"
    ? value
    : typeof value === "string"
      ? Number(value.trim())
      : Number.NaN;
  if (
    !Number.isFinite(parsed)
    || parsed < limits.min
    || parsed > limits.max
    || (limits.integer && !Number.isInteger(parsed))
  ) {
    throw new Error(
      `${label} must be between ${limits.min} and ${limits.max}${
        limits.integer ? " and must be an integer" : ""
      }.`,
    );
  }
  return String(parsed);
}

function optionalBoolean(value: unknown, label: string): string | null | undefined {
  if (value === undefined) return undefined;
  if (value === null || value === "") return null;
  if (typeof value === "boolean") return value ? "1" : "0";
  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase();
    if (["1", "true", "yes", "on"].includes(normalized)) return "1";
    if (["0", "false", "no", "off"].includes(normalized)) return "0";
  }
  throw new Error(`${label} must be a boolean or null.`);
}

function numberOr(value: string | undefined, fallback: number): number {
  const parsed = value === undefined ? Number.NaN : Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function enabled(value: string | undefined): boolean {
  return ["1", "true", "yes", "on"].includes(value?.trim().toLowerCase() ?? "");
}

function maskSecret(value: string | undefined) {
  if (!value) return { configured: false, masked: null };
  return {
    configured: true,
    masked: value.length < 8
      ? "********"
      : `${value.slice(0, 3)}...${value.slice(-4)}`,
  };
}

export const claudeRouteConfigExtension: RouteConfigExtensionV1 = {
  key: "claude",
  fields,
  parsePatch(value): ParsedPatch {
    const config = objectValue(value);
    const unknown = Object.keys(config)
      .filter((key) => !(key in fields));
    if (unknown.length) {
      throw new Error(`claude contains unsupported field(s): ${unknown.join(", ")}.`);
    }
    const language = optionalString(config.language, "claude.language");
    if (language !== undefined && language !== null && language !== "zh" && language !== "en") {
      throw new Error("claude.language must be one of: zh, en; or null.");
    }
    return {
      apiKey: optionalString(config.apiKey, "claude.apiKey", { secret: true }),
      workdir: optionalString(config.workdir, "claude.workdir"),
      promptFile: optionalString(config.promptFile, "claude.promptFile"),
      model: optionalString(config.model, "claude.model"),
      language,
      sessionWindowMinutes: optionalNumber(
        config.sessionWindowMinutes,
        "claude.sessionWindowMinutes",
        { min: 0, max: 24 * 60 },
      ),
      maxMediaMb: optionalNumber(
        config.maxMediaMb,
        "claude.maxMediaMb",
        { min: 1, max: 1_024 },
      ),
      maxTurns: optionalNumber(
        config.maxTurns,
        "claude.maxTurns",
        { min: 1, max: 1_000, integer: true },
      ),
      maxBudgetUsd: optionalNumber(
        config.maxBudgetUsd,
        "claude.maxBudgetUsd",
        { min: 0.01, max: 10_000 },
      ),
      timeoutMs: optionalNumber(
        config.timeoutMs,
        "claude.timeoutMs",
        { min: 1_000, max: 24 * 60 * 60_000, integer: true },
      ),
      allowCliAuth: optionalBoolean(config.allowCliAuth, "claude.allowCliAuth"),
      executable: optionalString(config.executable, "claude.executable"),
    };
  },
  snapshot(env): ClaudeRouteConfigSnapshot {
    return {
      apiKey: maskSecret(env.ANTHROPIC_API_KEY),
      workdir: env.WECHAT2ALL_CLAUDE_WORKDIR
        ?? env.WECHAT2ALL_CLAUDE_VAULT
        ?? null,
      promptFile: env.WECHAT2ALL_CLAUDE_PROMPT_FILE ?? null,
      model: env.WECHAT2ALL_CLAUDE_MODEL ?? null,
      language: env.WECHAT2ALL_CLAUDE_LANGUAGE === "en" ? "en" : "zh",
      sessionWindowMinutes: numberOr(
        env.WECHAT2ALL_CLAUDE_SESSION_WINDOW_MINUTES,
        15,
      ),
      maxMediaMb: numberOr(env.WECHAT2ALL_CLAUDE_MAX_MEDIA_MB, 50),
      maxTurns: numberOr(env.WECHAT2ALL_CLAUDE_MAX_TURNS, 40),
      maxBudgetUsd: numberOr(env.WECHAT2ALL_CLAUDE_MAX_BUDGET_USD, 1),
      timeoutMs: numberOr(env.WECHAT2ALL_CLAUDE_TIMEOUT_MS, 10 * 60_000),
      allowCliAuth: enabled(env.WECHAT2ALL_CLAUDE_ALLOW_CLI_AUTH),
      executable: env.WECHAT2ALL_CLAUDE_EXECUTABLE ?? null,
    };
  },
};
