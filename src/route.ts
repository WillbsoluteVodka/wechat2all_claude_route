import type {
  RouteDashboardContributionV1,
  RuntimeRoute,
} from "./host.js";

export const CLAUDE_ROUTE_ID = "claude";
export const CLAUDE_CONNECTOR_ID = "claude-route";

export function createClaudeDashboard(
  env: Readonly<Record<string, string | undefined>>,
): RouteDashboardContributionV1 {
  return {
    agent: {
      name: "Claude Agent Route",
      kind: "Claude Agent SDK",
      status: env.WECHAT2ALL_CLAUDE_WORKDIR || env.WECHAT2ALL_CLAUDE_VAULT
        ? "configured"
        : "needs-config",
      description:
        "Community-installed Claude Agent route for a local workspace or Obsidian vault.",
    },
    management: {
      setupCheck: true,
      configControls: [
        {
          configKey: "claude",
          field: "language",
          label: "LANGUAGE",
          values: [
            { value: "zh", label: "中文" },
            { value: "en", label: "ENGLISH" },
          ],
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
