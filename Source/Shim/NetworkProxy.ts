/**
 * @module Wind/Shim/NetworkProxy
 * @description
 * Intercepts global fetch() and XMLHttpRequest to route network calls
 * through Land's service tree instead of letting them flow directly to
 * external endpoints.
 *
 * Interception targets:
 *   - vscode-file:// URIs → read through Mountain's `file:read` IPC
 *   - Microsoft telemetry endpoints → silently discarded (204)
 *   - Extension gallery queries (marketplace.visualstudio.com / open-vsx.org)
 *     → refused: Rest substitutes ExtensionGalleryService with the null
 *     service, so the gallery is disabled by product decision
 *   - Everything else → passthrough to original fetch/XHR
 *
 * Gated behind TierShim - when TierShim=None, esbuild dead-code-eliminates
 * this entire module.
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

function isTelemetryEndpoint(url: string): boolean {
	return TelemetryPatterns.some((p) => url.includes(p));
}

// ──────────────────────────────────────
// Gallery patterns - extension marketplace
// ──────────────────────────────────────

const GalleryPatterns: readonly string[] = [
	"marketplace.visualstudio.com",

	"open-vsx.org",
];

function isGalleryEndpoint(url: string): boolean {
	return GalleryPatterns.some((p) => url.includes(p));
}

// ──────────────────────────────────────
// URL extraction helpers
// ──────────────────────────────────────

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

async function handleVSCodeFileRequest(
	url: string,

	_init?: RequestInit,
): Promise<Response> {
	try {
		const Parsed = new URL(url);

		const Relative = decodeURIComponent(Parsed.pathname);

		let Path: string;

		if (Parsed.hostname === "vscode-app") {
			const Root = await appRoot();

			if (!Root) {
				return new Response(null, {
					status: 404,
					statusText: "vscode-file: application root unavailable",
				});
			}

			Path = Root.replace(/\/$/, "") + Relative;
		} else {
			Path = Relative;
		}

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
// Gallery request handler
// ──────────────────────────────────────

async function handleGalleryRequest(
	_url: string,

	_init?: RequestInit,
): Promise<Response> {
	// Rest substitutes ExtensionGalleryService with the null service
	// (Rest/Substitute/Contract.rs); Land does not talk to the marketplace,
	// so gallery traffic is refused by product decision.
	return new Response(null, {
		status: 403,
		statusText:
			"extension gallery disabled (ExtensionGalleryService is the null substitution)",
	});
}

// ──────────────────────────────────────
// XMLHttpRequest interception
// ──────────────────────────────────────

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

		// Route extension gallery queries to Land's gallery
		if (isGalleryEndpoint(url)) {
			return handleGalleryRequest(url, init);
		}

		return originalFetch(input, init);
	} as typeof globalThis.fetch;
}

// ──────────────────────────────────────
// Public API
// ──────────────────────────────────────

/**
 * Install the network proxy layer. Must be called once at startup.
 * When TierShim=None, this is a no-op and esbuild removes the call site.
 */
export default function installNetworkProxy(): void {
	if (!IsEnabled) return;

	installFetchInterceptor();

	installXHRInterceptor();
}
