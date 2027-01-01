# VSCode Workbench Integration Guide

## Overview

This guide explains how to run the native VSCode workbench inside Tauri through
the [`Wind`][Wind] 🍃 element.

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                     Tauri Window                            │
│  ┌───────────────────────────────────────────────────────┐  │
│  │              Preload Script                           │  │
│  │  (Runs before page content)                           │  │
│  │  - Sets up window.vscode API                          │  │
│  │  - Shim Electron APIs (ipcRenderer, process)         │  │
│  │  - Loads Mountain configuration                      │  │
│  └───────────────────────────────────────────────────────┘  │
│                          ↓                                   │
│  ┌───────────────────────────────────────────────────────┐  │
│  │              Bootstrap Script                          │  │
│  │  (Main page content)                                  │  │
│  │  - Waits for window.vscode to be ready               │  │
│  │  - Initializes VSCode Workbench                       │  │
│  │  - Registers services                                 │  │
│  └───────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────┘
```

## File Structure

```
Element/Wind/
├── Source/
│   ├── Preload.ts              # Preload script for Tauri (window.vscode surface)
│   ├── Service/
│   │   ├── TauriMainProcessService.ts  # IMainProcessService over MountainIPCInvoke
│   │   └── Correlation.ts              # correlationID + cancel envelope
│   ├── IPC/                    # Channel registry, routes, stubs, events
│   ├── Shim/                   # Optional interception layer (TierShim=None default)
│   └── Configuration/          # Build-time configuration modules
├── Configuration/              # Compiled configuration (Rest Compile stage 1)
└── Target/                     # Compiled production sources (Rest Compile stage 2), including Preload.js
```

## Build Steps

### 1. Build [`Wind`][Wind] 🍃 Preload Script

```bash
cd Element/Wind
pnpm install
pnpm run prepublishOnly
```

`prepublishOnly.sh` (with its `Run.sh` dev-loop wrapper) drives `Rest Compile`
and produces the preload bundle consumed by `Tauri`.

### 2. Build [`Sky`][Sky] 🌌 (Frontend)

```bash
cd Element/Sky
pnpm install
pnpm run prepublishOnly
```

This builds the `Variant` shell that consumes [`Wind`][Wind] 🍃's `Target/`
output.

### 3. Build [`Mountain`][Mountain] ⛰️ (Tauri Backend)

```bash
cd Element/Mountain
cargo build
```

### 4. Run the Application

```bash
cd Element/..    # Land repository root
Maintain Build --Variant Mountain --Profile Debug
```

The build is single-`Variant`, configured at build time, and produces one
`.app`.

## Configuration

### Tauri Configuration (`Element/Mountain/tauri.conf.json`)

Key settings for VSCode integration:

```json
{
	"app": {
		"windows": [
			{
				"webview": {
					"preload": "../Wind/Target/Preload.js"
				}
			}
		]
	},
	"build": {
		"frontendDist": "../Sky/Target",
		"beforeDevCommand": "pnpm run Run --filter=@codeeditorland/sky --force"
	}
}
```

### CSP (Content Security Policy)

The configuration includes VSCode-specific CSP directives:

```json
{
	"csp": {
		"script-src": "'self' 'unsafe-inline' 'unsafe-eval' blob: http://localhost:* https://tauri.localhost",
		"frame-src": "'self' vscode-webview: http://localhost:* https://tauri.localhost",
		"font-src": "'self' vscode-remote-resource: vscode-managed-remote-resource: http://localhost:* https://tauri.localhost",
		"img-src": "'self' data: blob: vscode-remote-resource: vscode-managed-remote-resource: http://localhost:* https://tauri.localhost https:"
	}
}
```

## Required [`Mountain`][Mountain] ⛰️ Backend Commands

The following Tauri commands must be implemented in the Rust backend:

### `mountain_get_workbench_configuration`

Returns the VSCode sandbox configuration:

```rust
#[tauri::command]
async fn get_workbench_configuration() -> ISandboxConfiguration {
    // Return configuration with:
    // - windowId
    // - machineId
    // - sessionId
    // - appRoot
    // - userDataPath
    // - logLevel
    // - userEnv
    // - platform
    // - arch
    // - zoomLevel
    // - nls
    // - productConfiguration
}
```

### `mountain_ipc_send`

Sends IPC messages from renderer to backend:

```rust
#[tauri::command]
async fn ipc_send(channel: String, args: Vec<Value>) -> Result<(), Error> {
    // Handle IPC communication
    // Dispatch to appropriate service handlers
}
```

### `vscode_ipc:*`

Generic IPC invoke handler:

```rust
#[tauri::command]
async fn vscode_ipc_invoke(command: String, args: Vec<Value>) -> Result<Value, Error> {
    // Handle VSCode IPC commands
    // Map to appropriate backend services
}
```

### `mountain_fetch_shell_env`

Fetches shell environment variables:

```rust
#[tauri::command]
async fn fetch_shell_env() -> Result<HashMap<String, String>, Error> {
    // Return environment variables like PATH, HOME, etc.
}
```

## Debugging

### Enable DevTools

To debug the webview, enable devtools in Tauri configuration:

```json
{
	"app": {
		"windows": [
			{
				"webview": {
					"devtools": true
				}
			}
		]
	}
}
```

### Console Logging

The preload and bootstrap scripts include extensive logging:

```javascript
console.log("[Wind Preload] Initializing Wind environment...");
console.log("[Wind Bootstrap] VSCode Workbench initialized");
```

### Check window.vscode

Open DevTools console and verify:

```javascript
window.vscode;
// Should show: { ipcRenderer: {...}, process: {...}, context: {...}, ... }
```

## Current Status

###&#x2001;✅ Implemented

1. **Preload Script** (`Source/Preload.ts`)
    - `window.vscode` installed only under `IsTauri`
    - `ipcRenderer` and `process` mapped onto `Tauri`
    - `ipcMessagePort.acquire` handshake and `land-preload-ready` event

2. **Main Process Service** (`Source/Service/TauriMainProcessService.ts`)
    - `IMainProcessService` / `IChannel` over `MountainIPCInvoke`
    - `ChannelEventBridge` mapping onto `sky://` Tauri events
    - Tier routing and the refusal sentinel (`PromiseError` 202 `__IPC_ERROR__`)
      for unhandled channels; no stub table

3. **Build Configuration** (`Source/prepublishOnly.sh`)
    - `Rest Compile` stages for `Configuration/` and `Target/`
    - Environment aware (dev vs production)
    - Stage 3 emits declarations with `tsc`

4. **Tauri Integration** (`Element/Mountain/tauri.conf.json`)
    - Preload script configured
    - Window configuration for VSCode
    - CSP policies for VSCode resources

###&#x2001;⚠️ DEPRECATED

1. **Complete Service Layer Integration**
    - Connect remaining channel routes to [`Mountain`][Mountain] ⛰️ handlers
    - Mirror [`Wind`][Wind] 🍃's route → tier map in [`Mountain`][Mountain] ⛰️'s
      `WindServiceHandlers`

2. **Implement Rust Backend Commands**
    - `mountain_get_workbench_configuration`
    - `mountain_ipc_send`
    - `mountain_fetch_shell_env`

3. **Full Workbench Loading**
    - Load actual VSCode workbench code
    - Register all required VSCode services
    - Initialize workbench with proper configuration

4. **Testing & Validation**
    - Test with real VSCode source code
    - Validate the Electron → Tauri compatibility surface
    - Performance optimization

## Troubleshooting

### Issue: Preload script not loading

**Symptoms**: `window.vscode` is undefined

**Solutions**:

1. Verify the build output `Target/Preload.js` exists (Rest Compile stage 2 from
   `Source/Preload.ts`)
2. Check Tauri configuration `preload` path is correct
3. Enable devtools to see preload errors
4. Check console for "[Wind Preload] Initializing [`Wind`][Wind] 🍃
   environment..."

### Issue: Configuration not loading

**Symptoms**: Configuration errors or fallback mode

**Solutions**:

1. Implement `mountain_get_workbench_configuration` in Rust
2. Check console for [`Mountain`][Mountain] ⛰️ connection errors
3. Verify IPC communication is working
4. Check network requests in devtools

### Issue: Workbench not starting

**Symptoms**: No VSCode UI appears

**Solutions**:

1. Check Bootstrap.ts logs in console
2. Verify VSCode dependencies are available
3. Ensure all services are registered
4. Enable devtools for workbench errors

## Next Steps

1. **Build [`Wind`][Wind] 🍃**:

    ```bash
    cd Element/Wind
    pnpm install
    pnpm run prepublishOnly
    ```

2. **Verify Preload Output**: Check that the build output
   `Element/Wind/Target/Preload.js` exists (Rest Compile stage 2 from
   `Source/Preload.ts`)

3. **Test Tauri Integration**: Run `Maintain Build` and check console logs

4. **Implement Backend Commands**: Add the required Rust commands in
   [`Mountain`][Mountain] ⛰️

5. **Connect Routes**: Mirror [`Wind`][Wind] 🍃's route → tier map in
   [`Mountain`][Mountain] ⛰️'s `WindServiceHandlers`

## Resources

- [VSCode Source Code](https://github.com/CodeEditorLand/Wind/tree/Current/Dependency/Microsoft/Dependency/Editor/src)
- [Wind README](https://github.com/CodeEditorLand/Wind/tree/Current/README.md)
- [Tauri Documentation](https://tauri.app/guides/)

---

## Reference Links 🔗

[Air]: https://github.com/CodeEditorLand/Air
[Cache]: https://github.com/CodeEditorLand/Cache
[Cocoon]: https://github.com/CodeEditorLand/Cocoon
[Common]: https://github.com/CodeEditorLand/Common
[Echo]: https://github.com/CodeEditorLand/Echo
[Editor]: https://github.com/DependencyCodeEditorLand/Editor
[Exchange]: https://github.com/CodeEditorLand/Exchange
[Grove]: https://github.com/CodeEditorLand/Grove
[Land]: https://github.com/CodeEditorLand/Land
[Maintain]: https://github.com/CodeEditorLand/Maintain
[Mist]: https://github.com/CodeEditorLand/Mist
[Mountain]: https://github.com/CodeEditorLand/Mountain
[Rest]: https://github.com/CodeEditorLand/Rest
[SideCar]: https://github.com/CodeEditorLand/SideCar
[Sky]: https://github.com/CodeEditorLand/Sky
[Vine]: https://github.com/CodeEditorLand/Vine
[Water]: https://github.com/CodeEditorLand/Water
[Wind]: https://github.com/CodeEditorLand/Wind
[Worker]: https://github.com/CodeEditorLand/Worker
