/**
 * Structural host types for WeConnect Route Protocol v1.
 *
 * This package intentionally has no runtime dependency on WeConnect. The host
 * validates the exported package before activation and passes structurally
 * compatible objects to the route.
 */

export type RuntimeMessageKind =
  | "text"
  | "image"
  | "voice"
  | "video"
  | "file"
  | "mixed"
  | "unknown";

export interface RuntimeAttachment {
  id?: string;
  kind: Exclude<RuntimeMessageKind, "text" | "mixed" | "unknown">;
  fileName?: string;
  size?: number;
  durationMs?: number;
  mimeType?: string;
  raw: unknown;
}

export interface RuntimeMessage {
  id: string;
  platform: string;
  profileId: string;
  conversationId: string;
  senderId: string;
  recipientId?: string;
  timestamp: number;
  kind: RuntimeMessageKind;
  text?: string;
  attachments: RuntimeAttachment[];
  replyToken?: {
    userId: string;
    contextToken: string;
  };
  raw: unknown;
}

export interface RuntimeActionOptions {
  id?: string;
  dedupeKey?: string;
  maxAttempts?: number;
  retryDelayMs?: number;
  metadata?: Record<string, unknown>;
}

export type RuntimeAction =
  | ({
      type: "send_text";
      conversationId: string;
      text: string;
      contextToken?: string;
    } & RuntimeActionOptions)
  | ({
      type: "send_media";
      conversationId: string;
      filePath: string;
      caption?: string;
      contextToken?: string;
    } & RuntimeActionOptions)
  | ({
      type: "send_voice";
      conversationId: string;
      filePath: string;
      playtimeMs?: number;
      contextToken?: string;
    } & RuntimeActionOptions)
  | ({
      type: "typing";
      conversationId: string;
      status: "typing" | "cancel";
      contextToken?: string;
    } & RuntimeActionOptions)
  | ({ type: "noop"; reason?: string } & RuntimeActionOptions);

export interface RuntimeActionResult {
  action: RuntimeAction;
  ok: boolean;
  result?: unknown;
  error?: Error;
  attempts?: number;
  deduped?: boolean;
  durationMs?: number;
}

export interface RuntimeCachedMedia {
  id: string;
  messageId: string;
  attachmentId?: string;
  kind: RuntimeAttachment["kind"];
  fileName?: string;
  mimeType?: string;
  size: number;
  data: Buffer;
  filePath?: string;
}

export interface RuntimeMediaCacheStats {
  cacheDir?: string;
  profileId?: string;
  fileCount: number;
  totalBytes: number;
  oldestMtimeMs?: number;
  newestMtimeMs?: number;
}

export interface RuntimeRoute {
  id: string;
  profileId?: string;
  connectorId: string;
  enabled?: boolean;
  priority?: number;
  terminal?: boolean;
  metadata?: Record<string, unknown>;
  match?: {
    conversationId?: string;
    senderId?: string;
    kind?: RuntimeMessageKind | RuntimeMessageKind[];
    textIncludes?: string | string[];
    textCommands?: string | string[];
  };
}

export interface RuntimeHandlerContext {
  profileId: string;
  connectorId: string;
  client: unknown;
  route: RuntimeRoute;
  routes: {
    clearConversationRoute(profileId: string, conversationId: string): unknown;
  };
  media?: {
    downloadMessageMedia(input: {
      client: unknown;
      message: RuntimeMessage;
    }): Promise<RuntimeCachedMedia[]>;
    getCacheStats(profileId?: string): Promise<RuntimeMediaCacheStats>;
    clearCache(profileId?: string): Promise<RuntimeMediaCacheStats>;
  };
  dispatchActions?(actions: RuntimeAction[]): Promise<RuntimeActionResult[]>;
  [key: string]: unknown;
}

export interface RuntimeConnector {
  id: string;
  name?: string;
  handleMessage(
    message: RuntimeMessage,
    context: RuntimeHandlerContext,
  ): RuntimeAction[] | Promise<RuntimeAction[]>;
}

export interface RoutePermissionV1 {
  name: string;
  reason: string;
  optional?: boolean;
}

export interface RouteManifestV1 {
  protocol: "weconnect.route";
  protocolVersion: 1;
  id: string;
  packageName: string;
  displayName: string;
  version: string;
  description: string;
  license?: string;
  author?: { name: string; url?: string };
  homepage?: string;
  repository?: string;
  engines: { weconnect: string; node?: string };
  capabilities: string[];
  permissions: RoutePermissionV1[];
}

export interface RouteConfigExtensionV1 {
  key: string;
  fields: Record<string, string>;
  parsePatch(value: unknown): Record<string, string | null | undefined>;
  snapshot(env: Readonly<Record<string, string | undefined>>): unknown;
}

export interface RouteDashboardContributionV1 {
  agent?: {
    name: string;
    kind: string;
    status: string;
    description: string;
  };
  management?: {
    setupCheck?: boolean;
    configControls?: Array<{
      configKey: string;
      field: string;
      label: string;
      kind?: "select" | "text" | "secret" | "number";
      values?: Array<{
        value: string;
        label: string;
        title?: string;
      }>;
      placeholder?: string;
      description?: string;
      clearable?: boolean;
    }>;
    manualPermissions?: Array<{
      title: string;
      items: string[];
    }>;
    commands?: Array<{
      rule: string;
      description: string;
    }>;
  };
}

export interface RouteSetupCheckSnapshotV1 {
  status: "idle" | "checking" | "ready" | "error";
  checkedAt: string | null;
  items: Array<{
    status: "pass" | "missing" | "warn" | "unknown" | "info";
    message: string;
    section: string | null;
  }>;
  exitCode: number | null;
  error: string | null;
}

export interface RouteSetupCheckV1 {
  snapshot(): RouteSetupCheckSnapshotV1;
  refresh(): Promise<RouteSetupCheckSnapshotV1>;
}

export interface RouteModuleV1 {
  id: string;
  connectorId: string;
  connector: RuntimeConnector;
  route: RuntimeRoute;
  backend?: string;
  config?: RouteConfigExtensionV1;
  setupCheck?: RouteSetupCheckV1;
  dashboard?: RouteDashboardContributionV1;
  lifecycle?: {
    start?(): void | Promise<void>;
    stop?(): void | Promise<void>;
  };
}

export interface RouteLoggerV1 {
  debug(message: string, context?: Record<string, unknown>): void;
  info(message: string, context?: Record<string, unknown>): void;
  warn(message: string, context?: Record<string, unknown>): void;
  error(message: string, context?: Record<string, unknown>): void;
}

export interface RouteHostContextV1 {
  profileId: string;
  env: Readonly<Record<string, string | undefined>>;
  storageDir: string;
  logger: RouteLoggerV1;
}

export interface RoutePackageV1 {
  protocol: "weconnect.route";
  protocolVersion: 1;
  manifest: RouteManifestV1;
  create(context: RouteHostContextV1): RouteModuleV1;
}
