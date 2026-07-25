# WeConnect Claude Code Route

An independently downloadable WeConnect Community route that runs Claude Code
against a local project or Obsidian vault.

The route uses WeConnect only through Route Protocol v1. It owns its connector,
configuration schema, setup check, session state, dashboard contribution, and
lifecycle. Uninstalling it removes the route code without deleting its private
state or the user's workspace.

## Install

1. Install and start WeConnect.
2. Open **Community**.
3. Select **Claude Code** and approve its declared permissions.
4. Click **Install**.
5. Open the Claude Code route page and run **Refresh** after configuring it.

Removing the route from Community makes `/cd claude` unavailable immediately.
Reinstalling it restores the same route state.

## Prerequisites

This package bundles the Claude Agent SDK JavaScript, but deliberately does not
redistribute Anthropic's large platform-specific Claude Code executable.

- Install Claude Code from Anthropic:
  https://docs.anthropic.com/en/docs/claude-code/setup
- Configure an existing local workspace or Obsidian vault.
- Configure either an Anthropic API key or explicitly opt in to the local
  Claude Code account.

The setup check searches `PATH`, `~/.local/bin/claude`,
`~/.claude/local/claude`, `/opt/homebrew/bin/claude`, and
`/usr/local/bin/claude`. A custom executable can be selected with
`WECHAT2ALL_CLAUDE_EXECUTABLE`.

## Configuration

The route registers a `claude` config extension with WeConnect. Values are saved
in WeConnect's private local environment file and continue to work across route
uninstall/reinstall.

Minimum API-key setup:

```dotenv
ANTHROPIC_API_KEY=replace-me
WECHAT2ALL_CLAUDE_WORKDIR=/absolute/path/to/workspace
```

To use an already authenticated Claude Code account instead:

```dotenv
WECHAT2ALL_CLAUDE_ALLOW_CLI_AUTH=1
WECHAT2ALL_CLAUDE_WORKDIR=/absolute/path/to/workspace
```

Optional values:

```dotenv
WECHAT2ALL_CLAUDE_MODEL=claude-sonnet-4-5
WECHAT2ALL_CLAUDE_LANGUAGE=zh
WECHAT2ALL_CLAUDE_SESSION_WINDOW_MINUTES=15
WECHAT2ALL_CLAUDE_MAX_MEDIA_MB=50
WECHAT2ALL_CLAUDE_MAX_TURNS=40
WECHAT2ALL_CLAUDE_MAX_BUDGET_USD=1
WECHAT2ALL_CLAUDE_TIMEOUT_MS=600000
WECHAT2ALL_CLAUDE_PROMPT_FILE=/optional/path/to/prompt.md
WECHAT2ALL_CLAUDE_EXECUTABLE=/optional/path/to/claude
```

CLI account authentication is disabled by default. API keys are masked on
configuration reads and are never returned to the Community UI.

## Commands

- `/cd claude` — enter this route from the main assistant.
- `/status` — show workspace, authentication, executable and session state.
- `/new` — clear the current Claude session.
- `/help` — show route commands.
- `/cd ..` — return to the main assistant.

Text, images and regular files are supported. Images/files are saved under
`Wechat_Saved/` inside the configured workspace. Voice messages use their
transcript only; raw voice files are not forwarded. Video is rejected.

## Isolation and lifecycle

- Package name: `@weconnect-community/claude-route`
- Route id: `claude`
- Connector id: `claude-route`
- Private state: the host-assigned `routes/claude` directory
- Active Claude runs are aborted when the route is unloaded or uninstalled.
- Missing configuration or a missing executable affects only this route.
- The release artifact has no runtime import from the WeConnect monorepo.

## Development

```bash
npm install
npm run check
npm run package:release
```

`npm run package:release` creates a checksummed archive in `release/`.

See [docs/claude-route-protocol-review.md](docs/claude-route-protocol-review.md)
for the original protocol review.

Third-party licensing is documented in
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
