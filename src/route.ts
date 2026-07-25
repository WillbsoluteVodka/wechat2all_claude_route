import type {
  RouteDashboardContributionV1,
  RuntimeRoute,
} from "./host.js";

export const CLAUDE_ROUTE_ID = "claude";
export const CLAUDE_CONNECTOR_ID = "claude-route";

export function createClaudeDashboard(
  env: Readonly<Record<string, string | undefined>>,
): RouteDashboardContributionV1 {
  const workspace = (
    env.WECHAT2ALL_CLAUDE_WORKDIR ?? env.WECHAT2ALL_CLAUDE_VAULT
  )?.trim();
  const apiKeyConfigured = Boolean(env.ANTHROPIC_API_KEY?.trim());
  return {
    agent: {
      name: "Claude Agent Route",
      kind: "Claude Agent SDK",
      status: workspace && apiKeyConfigured ? "configured" : "needs-config",
      description:
        "Community-installed Claude Agent route for a local workspace or Obsidian vault.",
    },
    management: {
      setupCheck: true,
      configControls: [
        {
          configKey: "claude",
          field: "apiKey",
          label: "ANTHROPIC API KEY",
          kind: "secret",
          values: [],
          placeholder: "sk-ant-...",
          description: "Required. Stored in WeConnect's private local environment file.",
          clearable: true,
        },
        {
          configKey: "claude",
          field: "workdir",
          label: "WORKSPACE",
          kind: "text",
          values: [],
          placeholder: "/absolute/path/to/project-or-vault",
          description: "Existing local project or Obsidian vault used as Claude's workspace.",
          clearable: true,
        },
        {
          configKey: "claude",
          field: "language",
          label: "LANGUAGE",
          kind: "select",
          values: [
            { value: "zh", label: "中文" },
            { value: "en", label: "ENGLISH" },
          ],
        },
        {
          configKey: "claude",
          field: "model",
          label: "MODEL",
          kind: "text",
          values: [],
          placeholder: "Use Claude CLI default",
          clearable: true,
        },
        {
          configKey: "claude",
          field: "executable",
          label: "CLAUDE EXECUTABLE",
          kind: "text",
          values: [],
          placeholder: "Auto-detect from PATH",
          clearable: true,
        },
        {
          configKey: "claude",
          field: "promptFile",
          label: "PROMPT FILE",
          kind: "text",
          values: [],
          placeholder: "Use route-private prompt.md",
          description: "Must be inside the workspace or this route's private storage.",
          clearable: true,
        },
        {
          configKey: "claude",
          field: "sessionWindowMinutes",
          label: "SESSION WINDOW (MIN)",
          kind: "number",
          values: [],
          placeholder: "15",
        },
        {
          configKey: "claude",
          field: "maxMediaMb",
          label: "MAX MEDIA (MB)",
          kind: "number",
          values: [],
          placeholder: "50",
        },
        {
          configKey: "claude",
          field: "maxTurns",
          label: "MAX TURNS",
          kind: "number",
          values: [],
          placeholder: "40",
        },
        {
          configKey: "claude",
          field: "maxBudgetUsd",
          label: "MAX BUDGET (USD)",
          kind: "number",
          values: [],
          placeholder: "1",
        },
        {
          configKey: "claude",
          field: "timeoutMs",
          label: "TIMEOUT (MS)",
          kind: "number",
          values: [],
          placeholder: "600000",
        },
      ],
      commands: [
        { rule: "/status", description: "查看 Claude route 状态" },
        { rule: "/new", description: "新建 Claude session" },
        { rule: "/help", description: "查看 Claude route 命令" },
        { rule: "任意普通文本", description: "交给 Claude Code 处理" },
        { rule: "/cd ..", description: "回到主 Router" },
      ],
    },
  };
}

export function createClaudeRouteDefinition(profileId: string): RuntimeRoute {
  return {
    id: CLAUDE_ROUTE_ID,
    profileId,
    connectorId: CLAUDE_CONNECTOR_ID,
    priority: 850,
    terminal: true,
    match: {
      kind: "text",
      textCommands: [],
    },
    metadata: {
      assistantName: "claude",
      systemPrompt:
        "Claude Agent SDK + Obsidian vault，通过主 Router 的 /cd claude 进入。",
      description:
        "Community-installed Claude Agent route for a local workspace or Obsidian vault.",
      community: true,
    },
  };
}
