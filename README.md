# WeConnect Claude Agent Route

An independently downloadable WeConnect Community route that runs Anthropic's
Claude Agent SDK against a local project or Obsidian vault.

The route uses WeConnect only through Route Protocol v1. It owns its connector,
configuration schema, setup check, session state, dashboard contribution, and
lifecycle. Uninstalling it removes the route code without deleting its private
state or the user's workspace.

## Install

1. Install and start WeConnect.
2. Open **Community**.
3. Select **Claude Agent** and approve its declared permissions.
4. Click **Install**.
5. Open the Claude Agent route page, enter the API key and workspace, save them,
   then run **Refresh**.

Removing the route from Community makes `/cd claude` unavailable immediately.
Reinstalling it restores the same route state.

## Prerequisites

This package bundles the Claude Agent SDK JavaScript, but deliberately does not
redistribute Anthropic's large platform-specific Claude Code executable.

- Install Claude Code from Anthropic:
  https://code.claude.com/docs/en/setup
- Configure an existing local workspace or Obsidian vault.
- Configure an Anthropic API key for this third-party integration.

The setup check searches `PATH`, `~/.local/bin/claude`,
`~/.claude/local/claude`, `/opt/homebrew/bin/claude`, and
`/usr/local/bin/claude`. A custom executable can be selected with
`WECHAT2ALL_CLAUDE_EXECUTABLE`.

## Configuration

The route declares its own configuration controls through Route Protocol v1.
Open its route page in WeConnect to set the values below; they are saved in
WeConnect's private local environment file and continue to work across route
uninstall/reinstall.

Required setup:

```dotenv
ANTHROPIC_API_KEY=replace-me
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

Claude subscription/OAuth credentials are deliberately not accepted by this
third-party route. API keys are masked on configuration reads and are never
returned to the Community UI.

## Commands

- `/cd claude` — enter this route from the main assistant.
- `/status` — show workspace, authentication, executable and session state.
- `/new` — clear the current Claude session.
- `/help` — show route commands.
- `/cd ..` — return to the main assistant.

Text, images and regular files are supported. Images/files are saved under
`Wechat_Saved/` inside the configured workspace. Voice messages use their
transcript only; raw voice files are not forwarded. Video is rejected.

## Permissions and automatic approvals

The permission prompt describes the full authority used by this route:

- **Network:** the Claude executable calls Anthropic. The allowlisted `WebFetch` and
  `WebSearch` tools can access external websites. In a Git workspace,
  allowlisted `git pull` and `git push` commands can contact configured remotes.
- **Filesystem read/write:** Claude can read the configured workspace. The route
  uses the Agent SDK's `acceptEdits` permission mode, so allowlisted `Write` and
  `Edit` operations inside that workspace are approved automatically instead
  of pausing for an interactive confirmation.
- **Process spawn:** the route starts the user-installed Claude Code executable
  and its allowlisted tools. In repositories, only the declared Git command
  patterns are added: `status`, `diff`, `log`, `add`, `commit`, `push`, and
  `pull`.

Review the selected workspace and its Git remotes before using this route.
Do not install it if automatic workspace edits or allowlisted remote Git
operations are outside the authority you want to grant.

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

Third-party licensing is documented in
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
