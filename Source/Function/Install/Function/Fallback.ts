/**
 * # Wind/Source/Function/Install/Function/Fallback.ts: graceful degradation when Wind's preload install fails.
 *
 * @module Function/Install/Function/Fallback
 *
 * @see {@link Function/Install/Function/Install} Main installation function
 * @category Function
 *
 * ## Contract
 *
 * - `Fallback() -> void`: when `window.legacyBridge` is defined, assigns it to `window.vscode` and returns.
 * - Otherwise, when `window.vscode` is undefined, installs a minimal shim with `ipcRenderer` methods (`invoke` rejects with `Wind preload fallback: no IPC bridge available` instead of resolving an empty ack; `on`/`once`/`removeListener` return `{}`; `removeAllListeners`/`send` are no-ops) and `process: { platform: "web" }`.
 *
 * ## Limits
 *
 * - Does not replace an existing `window.vscode`; the shim never delivers events or reaches Mountain, so every `invoke` rejects.
 */

/**
 * Installs the legacy bridge as `window.vscode`, or a minimal no-op VSCode shim when neither exists.
 */
export function Fallback(): void {

	if (typeof (window as any).legacyBridge !== "undefined") {
		(window as any).vscode = (window as any).legacyBridge;

		return;
	}

	if (typeof (window as any).vscode === "undefined") {
		(window as any).vscode = {
			ipcRenderer: {
				invoke: async () => {
					throw new Error(
						"Wind preload fallback: no IPC bridge available",
					);
				},

				on: () => ({}),

				once: () => ({}),

				removeAllListeners: () => {},

				removeListener: () => ({}),

				send: () => {},
			},

			process: { platform: "web" },
		};
	}
}
