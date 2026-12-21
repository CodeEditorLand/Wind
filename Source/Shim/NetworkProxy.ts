/**
 * # Wind/Source/Shim/NetworkProxy.ts: fetch and XMLHttpRequest interception for `vscode-file://` reads and telemetry blocking.
 *
 * @module Wind/Shim/NetworkProxy
 *
 * ## Contract
 *
 * - `installNetworkProxy()` returns immediately when `Gate.IsEnabled` is false; otherwise it replaces `globalThis.fetch` and `XMLHttpRequest.prototype.open`/`send` once.
 * - `fetch` to a Microsoft telemetry host (`dc.services.visualstudio.com`, `vortex.data.microsoft.com`) resolves with a 204 response; `XMLHttpRequest` to the same hosts is aborted.
 * - `fetch` to a `vscode-file://` URI is served through Mountain's `Channel.FileRead` IPC; a `vscode-app` host resolves under the configuration's `appRoot`, and failures resolve to a 404 response.
 * - Every other URL passes through to the original `fetch` or `XMLHttpRequest`.
 *
 * ## Limits
 *
 * - `XMLHttpRequest` is only checked for telemetry hosts; `vscode-file://` routing applies to `fetch` alone.
 * - `handleVSCodeFileRequest` ignores the `RequestInit` argument.
 *
 * Because: the workbench reads packaged assets over the `vscode-file:` scheme, and the same module keeps Microsoft telemetry off the network.
 */

import { invoke as TauriInvoke } from "@tauri-apps/api/core";

import Channel from "../IPC/Channel.js";
import { IsEnabled } from "./Gate.js";

// ──────────────────────────────────────
// Telemetry blackhole - endpoints to discard
// ──────────────────────────────────────

const TelemetryPatterns: readonly string[] = [
	"dc.services.visualstudio.com",

	"vortex.data.microsoft.com",
];

/** True when `url` contains one of the blocked telemetry host names. */
function isTelemetryEndpoint(url: string): boolean {
	return TelemetryPatterns.some((p) => url.includes(p));
}

// ──────────────────────────────────────
// URL extraction helpers
// ──────────────────────────────────────

/** Read the request URL from a string, `URL` or `Request`. */
function extractURL(input: RequestInfo | URL): string {
	if (typeof input === "string") return input;

	if (input instanceof URL) return input.href;

	return input.url;
}

// ──────────────────────────────────────
// vscode-file:// handler
// ──────────────────────────────────────

// The application root Mountain boots the workbench with; the
// `vscode-file://vscode-app/<path>` authority maps onto it, the same way the
// native scheme handler in Mountain's `Entry.rs` resolves it.
let CachedAppRoot: string | null = null;

let AppRootPromise: Promise<string | null> | null = null;

/** Resolve and cache the application root reported by `mountain_get_workbench_configuration`. */
async function appRoot(): Promise<string | null> {
	if (CachedAppRoot) return CachedAppRoot;

	if (!AppRootPromise) {
		AppRootPromise = TauriInvoke<{ appRoot?: string }>(
			"mountain_get_workbench_configuration",
		)
			.then((Configuration) => {
				const Root =
					typeof Configuration?.appRoot === "string"
						? Configuration.appRoot
						: null;

				CachedAppRoot = Root;

				return Root;
			})
			.catch(() => null);
	}

	return AppRootPromise;
}

/**
 * Resolve one `vscode-file://` URL to a filesystem path: a `vscode-app` host
 * joins `AppRoot` (trailing slash stripped) to the decoded pathname; any other
 * host uses the decoded pathname; `Path` is `null` when `vscode-app` has no
 * `AppRoot`.
 */
export function ResolveVSCodeFilePath(
	URLString: string,

	AppRoot: string | null,
): { Host: string; Path: string | null; Relative: string } {
	const Parsed = new URL(URLString);

	const Relative = decodeURIComponent(Parsed.pathname);

	if (Parsed.hostname === "vscode-app") {
		return {
			Host: Parsed.hostname,

			Path:
				AppRoot === null ? null : AppRoot.replace(/\/$/, "") + Relative,

			Relative,
		};
	}

	return { Host: Parsed.hostname, Path: Relative, Relative };
}

/** Serve one `vscode-file://` URL through `Channel.FileRead`, mapping failures to a 404 response. */
async function handleVSCodeFileRequest(
	url: string,

	_init?: RequestInit,
): Promise<Response> {
	try {
		const Parsed = new URL(url);

		const Root = Parsed.hostname === "vscode-app" ? await appRoot() : null;

		const Resolved = ResolveVSCodeFilePath(url, Root);

		if (Resolved.Path === null) {
			return new Response(null, {
				status: 404,
				statusText: "vscode-file: application root unavailable",
			});
		}

		const Path = Resolved.Path;

		const Result = await TauriInvoke<unknown>("MountainIPCInvoke", {
			method: Channel.FileRead,
			params: [Path],
		});

		if (typeof Result === "string") {
			return new Response(Result, { status: 200 });
		}

		if (Result instanceof Uint8Array) {
			return new Response(Result as BodyInit, { status: 200 });
		}

		if (Array.isArray(Result)) {
			return new Response(
				new Uint8Array(Result as number[]) as BodyInit,

				{
					status: 200,
				},
			);
		}

		if (Result !== null && typeof Result === "object") {
			const Raw = (Result as { buffer?: unknown }).buffer;

			if (typeof Raw === "string") {
				return new Response(
					new Uint8Array(Buffer.from(Raw, "base64")) as BodyInit,

					{
						status: 200,
					},
				);
			}

			if (Raw instanceof Uint8Array) {
				return new Response(Raw as BodyInit, { status: 200 });
			}

			if (Array.isArray(Raw)) {
				return new Response(
					new Uint8Array(Raw as number[]) as BodyInit,

					{
						status: 200,
					},
				);
			}
		}

		return new Response(null, {
			status: 404,
			statusText: `vscode-file: unexpected result for ${Path}`,
		});
	} catch (Failure) {
		return new Response(null, {
			status: 404,
			statusText:
				Failure instanceof Error
					? Failure.message
					: "vscode-file read failed",
		});
	}
}

// ──────────────────────────────────────
// XMLHttpRequest interception
// ──────────────────────────────────────

/** Wrap `XMLHttpRequest.open`/`send` so telemetry requests are aborted. */
function installXHRInterceptor(): void {
	const OriginalXHR = globalThis.XMLHttpRequest;

	const OriginalOpen = OriginalXHR.prototype.open;

	const OriginalSend = OriginalXHR.prototype.send;

	OriginalXHR.prototype.open = function (
		method: string,

		url: string | URL,

		async?: boolean,

		username?: string | null,

		password?: string | null,
	): void {
		// Store the resolved URL for later use in send()
		(this as unknown as Record<string, unknown>)["__land_url"] = extractURL(
			typeof url === "string" ? url : url,
		);

		return OriginalOpen.call(
			this,

			method,

			url,

			async ?? true,

			username ?? null,

			password ?? null,
		);
	};

	OriginalXHR.prototype.send = function (
		body?: Document | XMLHttpRequestBodyInit | null,
	): void {
		const storedURL = (this as unknown as Record<string, unknown>)[
			"__land_url"
		] as string | undefined;

		const url = storedURL ?? "";

		// Discard telemetry
		if (isTelemetryEndpoint(url)) {
			// Abort silently - the caller gets an aborted XHR
			this.abort();

			return;
		}

		return OriginalSend.call(this, body);
	};
}

// ──────────────────────────────────────
// fetch() interception
// ──────────────────────────────────────

/** Replace `globalThis.fetch` with a wrapper that blocks telemetry and serves `vscode-file://`. */
function installFetchInterceptor(): void {
	const originalFetch: typeof globalThis.fetch =
		globalThis.fetch.bind(globalThis);

	globalThis.fetch = function (
		input: RequestInfo | URL,

		init?: RequestInit,
	): Promise<Response> {
		const url = extractURL(input);

		// Discard Microsoft telemetry silently
		if (isTelemetryEndpoint(url)) {
			return Promise.resolve(new Response(null, { status: 204 }));
		}

		// Route vscode-file:// through Mountain scheme handler
		if (url.startsWith("vscode-file://")) {
			return handleVSCodeFileRequest(url, init);
		}

		return originalFetch(input, init);
	} as typeof globalThis.fetch;
}

// ──────────────────────────────────────
// Public API
// ──────────────────────────────────────

/**
 * Install the fetch and XHR interceptors once at startup.
 * Returns immediately when the shim is disabled.
 */
export default function installNetworkProxy(): void {
	if (!IsEnabled) return;

	installFetchInterceptor();

	installXHRInterceptor();
}
