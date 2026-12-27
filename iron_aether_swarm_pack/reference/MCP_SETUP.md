# MCP_SETUP — connecting AI clients to Godot (status 2026-12-27)

## What is true right now on this host

- **No MCP bridge is needed to build or verify the game.** Every builder (OpenCode, Antigravity, any CLI agent) drives Godot through the CLI from `ROOT` (`C:\Users\Josef\Documents\Aether-Game\assets`): `godot --headless --path aether --import`, the scene-mode compile sweep `res://tools/parse_check.tscn`, `--quit-after 120` boot scan, `res://tools/smoke_test.tscn`, and the non-headless `viewer.tscn` PNG capture. These commands are the contract (`01_BUILDER_CONTRACT.md` §8) and they do not depend on MCP.
- **The Godot editor window that was open (`Aether - Godot Engine`, PID 22320) is on `C:\Users\Josef\Documents\aether`** — an empty default project, **not** our build target `C:\Users\Josef\Documents\Aether-Game\aether`. It only exposes Godot's built-in GDScript language server (`127.0.0.1:6005`) and debug adapter (`127.0.0.1:6006`) — diagnostics only, no scene/live-node control.
- To give an AI client a Godot MCP server, use one of:
  1. **CLI-driver MCP — `@coding-solo/godot-mcp`** (MIT, npm, verified to start on this host: prints `Godot MCP server running on stdio` once `GODOT_PATH` is set). Tools: `get_godot_version`, `list_projects`, `get_project_info`, `launch_editor`, `run_project` + `get_debug_output` + `stop_project`, `create_scene`, `add_node`, `load_sprite`, `save_scene`, `export_mesh_library`, `update_project_uids`. Works with the editor closed and with any project path.
  2. **Editor-bridge MCP — Godot MCP Toolkit**: install the editor addon into the *target* project (`aether\addons\…`), it listens on `127.0.0.1:6550–6560`; clients start the bridge `npx -y @npgamedev/godot-mcp-server` (npm, MIT, v1.1.2 verified on npm). Gives live editor control: open scene, inspect live nodes, play-mode input, screenshots, LSP diagnostics. Requires the Godot editor opened on `aether`. (Alternatives: Godot MCP Native — HTTP on `localhost:9080/mcp`, no Node; Funplay MCP; paid Godot MCP Pro; closed-source GDAI.)

## Working paths (use these verbatim)

```text
GODOT_PATH (console exe, gives stdout for run_project) = C:/Users/Josef/tools/godot-4.8/Godot_v4.8-stable_win64_console.exe
node.exe        = C:/Users/Josef/tools/node/node.exe
npx-cli.js      = C:/Users/Josef/tools/node/node_modules/npm/bin/npx-cli.js
TARGET PROJECT  = C:/Users/Josef/Documents/Aether-Game/aether
```

Windows clients that spawn stdio servers without a shell cannot run `npx`/`npx.cmd` directly → launch `node.exe npx-cli.js -y @coding-solo/godot-mcp` instead (no shell, no PATH dependency). Without `GODOT_PATH` the server falls back to `C:\Program Files\Godot\Godot.exe` (wrong on this host).

## 1. OpenCode (this agent) — applied to `assets\opencode.jsonc`

```jsonc
"godot": {
  "type": "local",
  "command": ["npx", "-y", "@coding-solo/godot-mcp"],
  "environment": {
    "GODOT_PATH": "C:/Users/Josef/tools/godot-4.8/Godot_v4.8-stable_win64_console.exe"
  },
  "protocol": "legacy",
  "timeout": { "startup": 90000, "catalog": 60000 },
  "disabled": false
}
```
OpenCode hot-reloads config (no restart). Tools appear as `godot_*` under Code Mode (`tools.godot.*`). Check with `/mcps` or `opencode mcp list` from `assets\`. The same entry can be added globally with `opencode mcp add godot --global --env GODOT_PATH=... -- npx -y @coding-solo/godot-mcp` (not done — kept project-local in `assets\opencode.jsonc`).

## 2. Claude Desktop — `%APPDATA%\Claude\claude_desktop_config.json` (pre-created)

```json
{
  "mcpServers": {
    "godot": {
      "command": "C:\\Users\\Josef\\tools\\node\\node.exe",
      "args": ["C:\\Users\\Josef\\tools\\node\\node_modules\\npm\\bin\\npx-cli.js", "-y", "@coding-solo/godot-mcp"],
      "env": { "GODOT_PATH": "C:\\Users\\Josef\\tools\\godot-4.8\\Godot_v4.8-stable_win64_console.exe" }
    }
  }
}
```
- File was pre-created on 2026-12-27 (the Claude Desktop app was not installed/registered on this Windows account yet — only `%LOCALAPPDATA%\Claude\logs` existed). If Claude Desktop is installed elsewhere or already has a config, open **Settings → Developer → Edit Config** and merge this `godot` entry into `mcpServers`.
- After editing: **quit Claude Desktop completely from the tray and relaunch**; the `godot` tools show up under the tools/connectors menu in a chat. Test prompt: *"Use get_godot_version and show the result."* Then *"get_project_info for C:/Users/Josef/Documents/Aether-Game/aether"*.
- First launch downloads the npm package via `npx -y` (needs network once).

## 3. Antigravity desktop — `C:\Users\Josef\.gemini\config\mcp_config.json` (applied, file was empty)

```json
{
  "mcpServers": {
    "godot": {
      "command": "C:/Users/Josef/tools/node/node.exe",
      "args": ["C:/Users/Josef/tools/node/node_modules/npm/bin/npx-cli.js", "-y", "@coding-solo/godot-mcp"],
      "env": { "GODOT_PATH": "C:/Users/Josef/tools/godot-4.8/Godot_v4.8-stable_win64_console.exe" },
      "timeoutSeconds": 600
    }
  }
}
```
- Same schema as the Antigravity docs (`mcpServers` → `command`/`args`/`env`/`timeoutSeconds`). In the app: **Plugins → Installed → MCP Servers → Copy Config File Path** opens this file; **Restart** the server from its ⋮ menu (or restart Antigravity) after edits. Repo-level `.agents\mcp_config.json` also works once the workspace is trusted.
- Antigravity lazy-loads tools: the agent reads `~/.gemini/antigravity/mcp/<server>/<tool>.json` schema files and calls them via `call_mcp_tool` (or mark hot tools `"eager": true` in the entry's `tools` map).

## 4. Optional: live-editor control (Godot MCP Toolkit)

Only needed if you want the AI to act inside the *open* editor / running game (open scene tree, live nodes, play-mode input, screenshots):

1. Open the **real** project in Godot: `godot --editor --path C:/Users/Josef/Documents/Aether-Game/aether` (or File → Open Project). Close the empty `Documents\aether` one.
2. Install the **Godot MCP Toolkit** addon into `aether\addons\` (AssetLib / its GitHub releases), enable it in Project Settings → Plugins; the plugin accepts connections on `127.0.0.1:6550–6560`.
3. In each client add a second server named e.g. `godot_live` (keep `godot` CLI server):
   - OpenCode: `{ "type": "local", "command": ["npx", "-y", "@npgamedev/godot-mcp-server"], "protocol": "legacy", "disabled": false }` under `mcp.servers` in `assets\opencode.jsonc`.
   - Claude Desktop / Antigravity: `"command": "<node.exe>", "args": ["<npx-cli.js>", "-y", "@npgamedev/godot-mcp-server"]` in the same `mcpServers` map.
4. Do **not** install editor-bridge addons into `aether` before Phase 0 of the build unless the plugin folder is added to `.gitignore`/kept out of the game slices' owned paths — slice A/E/F do not own `aether/addons/`.

## 5. Security notes

- Both servers run locally (stdio) and execute Godot/project code on request: approve tool calls, and keep the project under a recoverable checkpoint (git is not on PATH here — make a zip copy of `aether` before big runs).
- `@coding-solo/godot-mcp` starts the editor/project as a child of the MCP server; `launch_editor` on `aether` will open a second editor window if one is already open.
- Never commit tokens/config secrets; none of these entries contain secrets.
