import type {
  RouteManifestV1,
  RoutePackageV1,
} from "./host.js";
import path from "node:path";

import { ClaudeAgentSdkRunner } from "./agent.js";
import { claudeRouteConfigFromEnv } from "./config.js";
import { claudeRouteConfigExtension } from "./config-extension.js";
import { createClaudeRouteConnector } from "./connector.js";
import {
  CLAUDE_CONNECTOR_ID,
  CLAUDE_ROUTE_ID,
  createClaudeDashboard,
  createClaudeRouteDefinition,
} from "./route.js";
import { FileClaudeSessionStore } from "./session-store.js";
import { createClaudeSetupController } from "./setup.js";

export const CLAUDE_ROUTE_MANIFEST: RouteManifestV1 = {
  protocol: "weconnect.route",
  protocolVersion: 1,
  id: CLAUDE_ROUTE_ID,
  packageName: "@weconnect-community/claude-route",
  displayName: "Claude Code",
  version: "0.1.0",
  description:
    "Run Claude Code from WeChat against a local workspace or Obsidian vault.",
  license: "MIT",
  author: {
    name: "WillbsoluteVodka",
    url: "https://github.com/WillbsoluteVodka",
  },
  homepage: "https://github.com/WillbsoluteVodka/wechat2all_claude_route",
  repository: "https://github.com/WillbsoluteVodka/wechat2all_claude_route",
  engines: { weconnect: ">=0.1.0 <2", node: ">=20" },
  capabilities: [
    "text-input",
    "media-input",
    "text-output",
    "media-output",
    "setup-check",
    "config",
    "lifecycle",
  ],
  permissions: [
    {
      name: "network",
      reason: "Call Anthropic through the user-installed Claude Code executable.",
    },
    {
      name: "filesystem:read",
      reason: "Read the configured workspace and user-provided attachments.",
    },
    {
      name: "filesystem:write",
      reason: "Persist route sessions and edit files in the configured workspace.",
    },
    {
      name: "process:spawn",
      reason: "Run the user-installed Claude Code executable and approved tools.",
    },
  ],
};

export const routePackage: RoutePackageV1 = {
  protocol: "weconnect.route",
  protocolVersion: 1,
  manifest: CLAUDE_ROUTE_MANIFEST,
  create(context) {
    const env = context.env as NodeJS.ProcessEnv;
    const config = claudeRouteConfigFromEnv({
      stateDir: context.storageDir,
      env,
    });
    const runner = new ClaudeAgentSdkRunner(config);
    const setup = createClaudeSetupController(env, context.storageDir);
    const connector = createClaudeRouteConnector({
      id: CLAUDE_CONNECTOR_ID,
      config,
      runner,
      sessions: new FileClaudeSessionStore(
        path.join(context.storageDir, "sessions.json"),
      ),
      onError(error, operationContext) {
        context.logger.error(error.message, {
          operation: operationContext.operation,
          conversationId: operationContext.message.conversationId,
        });
      },
    });
    return {
      id: CLAUDE_ROUTE_ID,
      connectorId: CLAUDE_CONNECTOR_ID,
      connector,
      route: createClaudeRouteDefinition(context.profileId),
      backend: "claude-agent-sdk",
      config: claudeRouteConfigExtension,
      dashboard: createClaudeDashboard(env),
      setupCheck: setup,
      lifecycle: {
        async start() {
          await setup.refresh();
        },
        stop() {
          setup.stop();
          runner.close();
        },
      },
    };
  },
};

export default routePackage;
