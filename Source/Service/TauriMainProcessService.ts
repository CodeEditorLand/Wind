import { SelectTransport, TierOf, WindRoute } from "../Configuration/Route.js";

import { ChannelEventBridge } from "../IPC/ChannelEvent.js";

import { ResolveRoute } from "../IPC/ChannelRoute.js";

import { ChannelRouteTier } from "../IPC/ChannelRouteMap.js";

import { StubChannels } from "../IPC/ChannelStub.js";

import { MarkFileSystemError } from "../IPC/FileSystemError.js";

// ── Shim imports ──
import { IsEnabled } from "../Shim/Gate.js";

import { createInterceptedInvoke } from "../Shim/IPCInterceptor.js";

import { SwallowMap } from "../Shim/SwallowMap.js";

import {
	CancelledError,
	RequestWithCorrelation,
	type Cancellation,
	type CancellationTokenLike,
	type InvokeFn,
} from "./Correlation.js";

import type {
	MountainDispatch,
	MountainDispatchOptions,
} from "../Transport/MountainDispatch.js";

import { FileStat, LocalFileSystemChannel } from "./Generated/IPCStat.js";

import { IPCChannelError } from "../Types/Error/IPCChannelError.js";

import * as MistWS from "./MistWebSocketTransport.js";

/**
 * # Wind/Source/Service/TauriMainProcessService.ts: `IChannel` bridge from the workbench to Mountain, Cocoon and Mist.
 *
 * @module TauriMainProcessService
 *
 * ## Contract
 *
 * - `TauriMainProcessService.getChannel(name)` returns one cached `IChannel` per name, resolving its route prefix with `ResolveRoute`.
 * - `TauriChannel.call(command, argument, cancellationToken)` answers stub-listed commands from `StubChannels` first, then dispatches by the resolved tier: `Node` to Cocoon through `cocoon:request`, `WebSocket` to Mist when `TierWebSocket` is not `Disabled` and Mist is available, otherwise to `MountainIPCInvoke`; `NodeDeferred` falls back to Cocoon on `undefined` or on error.
 * - Every Mountain and Cocoon request goes through the `MountainDispatch` seam (`Transport/MountainDispatch.ts`): the default `TauriMountainDispatch` sends `MountainIPCInvoke` via `RequestWithCorrelation`, while a service constructed with `CreateGrpcMountainDispatch(client)` (`Service/GrpcChannelClient.ts`) sends the same methods through `Vine.RendererService.Call`/`Notify`; stubs, tiers, routing and file-system shaping are shared. An abort signal, cancellation token or timeout rejects with `CancelledError`.
 * - `listen` prefers `Dispatch.Listen` (gRPC `Watch`) when the dispatch provides one; the Tauri default keeps the legacy `sky://` listener and the `legacy-events-retired` rule.
 * - Tauri's invoke function is resolved from `window.__TAURI__.core.invoke`, then `window.__TAURI__.invoke`, then `window.__TAURI_INTERNALS__.invoke`.
 * - An unresolved call rejects with `IPCChannelError` instead of resolving an empty ack: no Tauri invoke when a non-stub command is dispatched, a Cocoon `cocoon:request` failure (Node tier, or the NodeDeferred fallback after a Mountain miss/error), and a command with no route prefix and no stub. A Mountain answer of `undefined` on the Mountain tier is returned as-is (it is Mountain's answer, not a default).
 * - Emits no `console.*` output; tracing uses `performance.mark`/`performance.measure` and the buffered `RenderDevLog` sink in dev builds.
 * - `registerChannel` is a no-op; `dispose()` clears the channel cache; `InitializeWebSocket(port, secret)` delegates to `MistWebSocketTransport.Initialize`.
 * - When the build-time shim is enabled, the constructor installs the `quickInput:*` RedirectBus handlers (`Shim/QuickInputRedirect.ts`) so swallowed `showQuickPick`/`showInputBox` calls are answered through `__CEL_SERVICES__.QuickInput` instead of resolving `undefined`.
 * - Tiers and the renderer transport are read once from the single Route record (`../Configuration/Route.js`): `TierOf(WindRoute, Name)` supplies every `Tier*` value (generated `Utility/Tier.ts` defaults merged with the resolved manifest environment), the route prefix → tier capability table is the generated `ChannelRouteTier` mirror (`../IPC/ChannelRouteMap.js`, projected from Common's `Route::Tier`), and `SelectTransport(WindRoute)` decides whether the legacy `sky://` event bridge (`ChannelEventBridge`) is active; vanilla workbench routes retire it and `listen` traces `legacy-events-retired`.
 *
 * ## Limits
 *
 * - Tier selection and transport selection read the Route record once at module load and cannot change at runtime.
 * - Cocoon receives the correlation id but does not honour cancellation yet.
 * - `readFile` and `read` results on file-system channels are reshaped for the workbench; other channel results pass through unchanged.
 * - A `listen` event with no `ChannelEventBridge` wire and no `readFileStream` reader returns a no-op disposable and records a `listen-miss` trace mark.
 */

/** Structural VS Code `Event` shape: subscribe, return a disposable. */
interface VSCodeEvent<T> {
	(Listener: (Event: T) => void): { dispose(): void };
}

/** Structural VS Code `IChannel` shape: call and listen. */
interface IChannel {
	call<T>(
		Command: string,

		Argument?: unknown,

		CancellationToken?: unknown,
	): Promise<T>;

	listen<T>(Event: string, Argument?: unknown): VSCodeEvent<T>;
}

// Inline trace - performance.mark() collected by the build's trace bridge.
const _Trace = (Tag: string, Message: string): void => {
	try {
		performance.mark(`land:${Tag}:${Message}`);
	} catch {}
};

// Mirror tagged lines into Mountain's dev-log file sink so
// `Trace=<tag> tail -f Mountain.dev.log` picks up TS-originated
// traffic alongside Rust `dev_log!` output. Fire-and-forget - never
// awaits, never throws. Mountain short-circuits cheaply when the tag
// isn't enabled. Entries buffer for 100ms and flush as a single
// `RenderDevLog` invoke per tag (the Rust command takes one message
// string, so the batch is newline-joined), capped at 20 entries per
// flush window - overflow is dropped and counted in a trailing line.
// One invoke per burst instead of one per error keeps IPC-error
// storms during extension activation from competing with real IPC
// traffic on the Tauri invoke channel. Sends BOTH casings
// (`Tag`/`Message` + `tag`/`message`) so Tauri's param-case handling
// doesn't require a guess - the Rust command coalesces whichever
// arrived populated.
/** Buffered dev-log entries awaiting the next flush. */
const _DevLogBuffer: Array<{ Tag: string; Message: string }> = [];

/** Entries dropped because the buffer was full in the current flush window. */
let _DevLogDropped = 0;

/** Pending flush timer, or `null` when no flush is scheduled. */
let _DevLogFlushTimer: ReturnType<typeof setTimeout> | null = null;

/** Flush buffered dev-log entries grouped by tag through `RenderDevLog`. */
const _DevLogFlush = (): void => {
	_DevLogFlushTimer = null;

	const Batch = _DevLogBuffer.splice(0, _DevLogBuffer.length);

	const Dropped = _DevLogDropped;

	_DevLogDropped = 0;

	if (Batch.length === 0) return;

	try {
		const Internals = (window as any).__TAURI_INTERNALS__;

		const Invoke =
			(window as any).__TAURI__?.core?.invoke ??
			(window as any).__TAURI__?.invoke ??
			Internals?.invoke;

		if (typeof Invoke !== "function") {
			_WarnDevLogSinkFailure("missing-invoke");

			return;
		}

		if (Dropped > 0) {
			Batch.push({
				Message: `(+${Dropped} entries dropped this flush window)`,

				Tag: Batch[Batch.length - 1]?.Tag ?? "channel-stub",
			});
		}

		const ByTag = new Map<string, string[]>();

		for (const Entry of Batch) {
			const Lines = ByTag.get(Entry.Tag);

			if (Lines) Lines.push(Entry.Message);
			else ByTag.set(Entry.Tag, [Entry.Message]);
		}

		for (const [Tag, Messages] of ByTag) {
			const Message = Messages.join("\n");

			Invoke("RenderDevLog", {
				Message,
				Tag,
				message: Message,
				tag: Tag,
			}).catch((Err: unknown) => {
				_WarnDevLogSinkFailure("invoke", Err);
			});
		}
	} catch (Err) {
		_WarnDevLogSinkFailure("flush", Err);
	}
};

/** Queue one dev-log line, dropping it when the buffer holds 20 entries, and schedule a flush. */
const _DevLogForward = (Tag: string, Message: string): void => {
	if (_DevLogBuffer.length >= 20) {
		_DevLogDropped += 1;
	} else {
		_DevLogBuffer.push({ Message, Tag });
	}

	if (_DevLogFlushTimer === null) {
		_DevLogFlushTimer = setTimeout(_DevLogFlush, 100);
	}
};

// ── Stub / failure observability ──────────────────────────────────────────
// A deliberate static stub and a real IPC failure must be distinguishable
// to a caller. Both warnings route through the dev-log sink above and are
// gated to debug builds the same way as the telemetry bridges - Vite
// folds `import.meta.env.DEV` to a literal, so production dead-codes the
// payloads. Every path is wrapped: a missing logger, a malformed error or
// a re-entrant call degrades to a no-op rather than throwing into the IPC
// path the warning is meant to observe.
/** Channels already reported as stubbed, so each channel warns once. */
const _WarnedStubChannels = new Set<string>();

/** Convert an unknown thrown value to a string without throwing. */
const _SafeError = (Value: unknown): string => {
	try {
		return String(Value);
	} catch {
		return "[unprintable error]";
	}
};

/** Report in dev builds, once per channel, that `Channel.Method` returned a static stub. */
const WarnStub = (Channel: string, Method: string): void => {
	try {
		if (!(import.meta as any).env?.DEV) return;

		if (_WarnedStubChannels.has(Channel)) return;

		_WarnedStubChannels.add(Channel);

		_DevLogForward(
			"channel-stub",

			`stub channel=${Channel} method=${Method} (deliberate static response)`,
		);
	} catch {}
};

/** Report an IPC failure to the dev-log sink in dev builds. */
const WarnFailure = (Operation: string, Error: unknown): void => {
	try {
		if (!(import.meta as any).env?.DEV) return;

		_DevLogForward(
			"ipc-failure",

			`failure ${Operation} err=${_SafeError(Error)}`,
		);
	} catch {}
};

// The dev-log sink is itself the transport for `WarnStub`/`WarnFailure`;
// a warning routed back through a broken sink would vanish with it. Sink
// failures are therefore reported on the file's tracing channel
// (`performance.mark` - zero console.* output) and rate-limited so a
// persistently dead sink cannot flood the mark buffer. DEV-only and
// non-throwing: a missing `performance`, an undefined error, a repeated
// failure or a closed channel all degrade to no-ops.
/** Count of dev-log sink failures seen so far. */
let _DevLogSinkFailures = 0;

/** Mark the first and every 100th dev-log sink failure on the tracing channel. */
const _WarnDevLogSinkFailure = (Where: string, Err?: unknown): void => {
	try {
		if (!(import.meta as any).env?.DEV) return;

		_DevLogSinkFailures += 1;

		// First failure and every 100th thereafter - bounded regardless of
		// volume; the running count rides in the mark detail.
		if (_DevLogSinkFailures !== 1 && _DevLogSinkFailures % 100 !== 0)
			return;

		performance.mark(`land:devlog-sink-failure:${Where}`, {
			detail: {
				count: _DevLogSinkFailures,
				error: _SafeError(Err),
			},
		});
	} catch {}
};

// Timed trace - wraps an async operation with start/end marks + measure.
// The build's trace bridge picks up the measure as a span with real duration.
/** Mark the start and end of `MethodName` under `Tag`/`Label` and record a measure, rethrowing failures after marking them. */
const _TimedTrace = async <T>(
	Tag: string,

	Label: string,

	MethodName: () => Promise<T>,
): Promise<T> => {
	const MarkName = `land:${Tag}:${Label}`;

	const StartMark = `${MarkName}:start`;

	try {
		performance.mark(StartMark);
	} catch {}

	try {
		const Result = await MethodName();

		try {
			performance.measure(MarkName, StartMark);
		} catch {}

		return Result;
	} catch (Error) {
		try {
			performance.mark(`${MarkName}:error`, {
				detail: { error: String(Error) },
			});
		} catch {}

		try {
			performance.measure(MarkName, StartMark);
		} catch {}

		throw Error;
	}
};

// ============================================================================
// Channel → Mountain Route Mapping
// ============================================================================

// The route prefix is resolved by `ResolveRoute` (`../IPC/ChannelRoute.js`)
// from the generated `Channel` registry plus the alias table; there is no
// hand-maintained channel list here.

// `output` deliberately NOT fire-and-forget: Mountain's
// `output:createOutputChannel`/`registerLogger` handlers return handles
// the workbench callers consume, so those calls must round-trip.
/** Channels whose `call` is fired without awaiting a reply. */
const FireAndForgetChannels = new Set(["logger"]);

// Channel-event → `sky://` Tauri event mapping lives in
// `../IPC/ChannelEvent.js` so this service and Sky's binary-IPC loopback
// read one table.

/** Channels whose byte results are reshaped into `VSBuffer`-shaped objects for the workbench. */
const FileSystemChannels: ReadonlySet<string> = new Set([
	LocalFileSystemChannel,
]);

/** File-system commands whose errors are wrapped with a VS Code `code` and `fileOperationResult`. */
const FileSystemThrowCommands = new Set([
	FileStat.Command,

	"readFile",

	"writeFile",

	"readdir",

	"mkdir",

	"delete",

	"rename",

	"renameFileAtomic",

	"copy",

	"open",

	"close",

	"read",

	"write",

	"realpath",

	"cloneFile",
]);

// ============================================================================
// Tier gate - dual-track IPC routing
// ============================================================================

// `TierIPC` values (from .env.Land via turbo globalEnv):
//   "Mountain"     (default) - all calls go to Mountain/Tauri IPC
//   "NodeDeferred" - Mountain first; fall through to Cocoon on undefined/miss
//   "Node"         - all calls to Cocoon via cocoon:request (pure Node.js)
//
// The tiers and the renderer transport come from the single Route record
// (`../Configuration/Route.js`), which merges the generated `Utility/Tier.ts`
// defaults with the resolved manifest environment; no env copy lives here.
/** Renderer transport selection for this route (legacy `sky://` bridge only when active). */
const Transport = SelectTransport(WindRoute);

/** Global IPC tier from the resolved Route, defaulting to `"Mountain"`. */
const _TierIPC: string = TierOf(WindRoute, "IPC") ?? "Mountain";

// Per-subsystem tier resolution (TIER-SYSTEM Step 4b): each route prefix's
// tier capability comes from the generated `ChannelRouteTier` mirror
// (`../IPC/ChannelRouteMap.js`, projected from `Route::Tier` in Common's
// `Channel.rs` - the same rows Mountain's dispatcher gates on). A prefix
// whose capability resolves to "Node" bypasses Mountain even when
// `_TierIPC === "Mountain"`; prefixes with no mapping fall to `_TierIPC`.
/** Read `Tier<Name>` from the resolved Route tiers, or `undefined` when unset. */
function _ReadTier(Name: string): string | undefined {
	return TierOf(WindRoute, Name);
}

const _TierWebSocket: string = _ReadTier("WebSocket") ?? "Disabled";

/** Route prefix → the tier that serves it; unknown prefixes fall to `_TierIPC`. */
const _RouteTier: Readonly<Record<string, string>> = Object.fromEntries(
	Object.entries(ChannelRouteTier).map(([Prefix, Capability]) => [
		Prefix,

		_ReadTier(Capability) ?? "Mountain",
	]),
);

/** Tier for `RoutePrefix`, falling back to `_TierIPC` when the prefix has no mapping. */
function _ResolveTierForRoute(RoutePrefix: string | null): string {
	if (!RoutePrefix) return _TierIPC;

	return _RouteTier[RoutePrefix] ?? _TierIPC;
}

/**
 * Resolve the host's Tauri invoke function.
 *
 * Tauri v2 with `withGlobalTauri` exposes `window.__TAURI__.core.invoke`; older
 * and global builds use `window.__TAURI__.invoke`; a page whose content script
 * injected only the internals exposes `window.__TAURI_INTERNALS__.invoke`.
 * Returns `undefined` outside Tauri; callers raise `IPCChannelError` instead of
 * silently degrading.
 */
function _ResolveInvoke(): InvokeFn | undefined {
	const Host = (globalThis as any).window;

	if (Host === undefined) return undefined;

	const Invoke =
		Host.__TAURI__?.core?.invoke ??
		Host.__TAURI__?.invoke ??
		Host.__TAURI_INTERNALS__?.invoke;

	return typeof Invoke === "function" ? (Invoke as InvokeFn) : undefined;
}

// ============================================================================
// MountainDispatch - invoke vs gRPC request seam
// ============================================================================

/** Whether `Dispatch` can send requests right now (a dispatch without `Available` is assumed usable). */
function _DispatchAvailable(Dispatch: MountainDispatch): boolean {
	return Dispatch.Available !== undefined ? Dispatch.Available() : true;
}

/**
 * The unchanged Tauri default: one `MountainIPCInvoke` through the intercepted
 * Tauri invoke, under `RequestWithCorrelation`.
 */
export class TauriMountainDispatch implements MountainDispatch {
	constructor(
		private readonly ResolveInvokeFn: () =>
			InvokeFn | undefined = _ResolveInvoke,
	) {}

	/** True when the host exposes a Tauri invoke. */
	Available(): boolean {
		return this.ResolveInvokeFn() !== undefined;
	}

	/** Send `Method` to Mountain through the intercepted `MountainIPCInvoke`, reporting failures to the dev-log sink. */
	async Request<T = unknown>(
		Method: string,

		Params: unknown[],

		Options: MountainDispatchOptions = {},
	): Promise<T> {
		const Invoke = this.ResolveInvokeFn();

		if (Invoke === undefined) {
			// Callers that need an error check `Available()` first; this mirrors
			// the old `InvokeMountain` no-host answer (`undefined`) for
			// fire-and-forget and stream paths.
			return undefined as T;
		}

		// Shim: wrap invoke through IPCInterceptor for TierShim gate.
		// When TierShim is None the interceptor is a no-op passthrough;
		// the build dead-code-eliminates the wrapping when TierShim=None.
		const invoke = createInterceptedInvoke(Invoke);

		// `tauri-invoke` tag: previously fired `_DevLogForward` after EVERY
		// successful (and failed) `MountainIPCInvoke`. Even though
		// Mountain's `dev_log!` macro silently drops disabled tags, the
		// IPC ROUND TRIP that delivers the log line ALREADY HAPPENED -
		// Tauri's invoke channel serialises the call and queues it behind
		// any in-flight invokes. During extension boot this *doubled* IPC
		// traffic and saturated the channel, queueing keystrokes (which
		// share the same WebKit message channel as IPC replies on macOS)
		// behind the log noise. Symptom: the user typed in the editor,
		// nothing visible happened, then later switched focus and the
		// queued keystrokes flushed into the new focused element. Fix: drop
		// the success-case forward; the
		// Rust-side `[DEV:IPC] done: <method> ok=true t_ns=...` line
		// already carries the same data at ns precision and is
		// filterable via `Trace=ipc`. Failures still forward (rare,
		// stack-trace context worth the cost).
		const Start =
			typeof performance !== "undefined" ? performance.now() : Date.now();

		try {
			return await RequestWithCorrelation<T>(
				invoke as InvokeFn,

				Method,

				Params,

				Options as Cancellation,
			);
		} catch (Error) {
			// A cancelled request is the caller's own doing; the dev-log sink must
			// not receive one line per abandoned request.
			if (Error instanceof CancelledError) throw Error;

			_DevLogForward(
				"tauri-invoke",

				`[TauriInvoke] method=${Method} ok=false elapsed_ms=${(
					(typeof performance !== "undefined"
						? performance.now()
						: Date.now()) - Start
				).toFixed(2)} err=${String(Error)}`,
			);

			throw Error;
		}
	}
}

/** Build the Tauri invoke dispatch (the default `MountainDispatch`). */
export function CreateTauriMountainDispatch(
	ResolveInvokeFn?: () => InvokeFn | undefined,
): MountainDispatch {
	return new TauriMountainDispatch(ResolveInvokeFn);
}

// Forward a call to Cocoon's Node.js runtime via Mountain's `cocoon:request`
// bridge. Mountain relays the call over gRPC to Cocoon, which owns the
// Node.js implementation (extension host namespaces, workspace state, etc.).
// Rejects with `IPCChannelError` when the dispatch transport is unavailable
// (non-Tauri env) and rethrows a failed request instead of resolving an empty ack.
//
// The correlation id rides along so a cancel names this request; Cocoon does
// not honour it yet. A cancellation is re-thrown, never folded into undefined.
/** Send `Method` to Cocoon through `cocoon:request` via `Dispatch`, rejecting when the transport is unavailable or the call fails. */
async function _InvokeViaNode(
	Dispatch: MountainDispatch,

	Method: string,

	Params: unknown[],

	Options: Cancellation = {},
): Promise<unknown> {
	if (!_DispatchAvailable(Dispatch)) {
		throw new IPCChannelError(
			Method,

			"no Tauri IPC invoke available (Cocoon backend unreachable)",
		);
	}

	try {
		return await Dispatch.Request(
			"cocoon:request",

			[Method, Params.length === 1 ? Params[0] : Params],

			Options,
		);
	} catch (Error) {
		if (Error instanceof CancelledError) throw Error;

		WarnFailure(`_InvokeViaNode ${Method}`, Error);

		throw Error;
	}
}

// ============================================================================
// TauriChannel - implements IChannel
// ============================================================================

/**
 * Decode a base64 wire buffer. Legacy number arrays are still accepted so a
 * mixed-version Mountain keeps working during rollout.
 */
function DecodeWireBytes(Value: unknown): Uint8Array | null {
	if (Array.isArray(Value)) return new Uint8Array(Value as number[]);

	if (typeof Value === "string") {
		return new Uint8Array(Buffer.from(Value, "base64"));
	}

	if (Value instanceof Uint8Array) return Value;

	return null;
}

/** `IChannel` implementation dispatching one workbench channel through the tier and stub tables. */
class TauriChannel implements IChannel {
	constructor(
		private readonly ChannelName: string,

		private readonly RoutePrefix: string | null,

		private readonly Dispatch: MountainDispatch = new TauriMountainDispatch(),
	) {}

	/** Resolve `Command` through stubs, tiers or Mountain and adapt file-system results and errors. */
	async call<T>(
		Command: string,

		Argument?: unknown,

		CancellationToken?: unknown,
	): Promise<T> {
		_Trace("ipc", `${this.ChannelName}.${Command}`);

		// The caller's abandonment source. `IChannel.call` hands over VS Code's
		// CancellationToken; it stays typed `unknown` here so this file does not
		// import the workbench for a shape it only forwards.
		const Abandonment: Cancellation =
			CancellationToken === undefined
				? {}
				: { Token: CancellationToken as CancellationTokenLike };

		if (FireAndForgetChannels.has(this.ChannelName)) {
			if (this.RoutePrefix) {
				this.Dispatch.Request(
					`${this.RoutePrefix}:${Command}`,

					Argument !== undefined
						? Array.isArray(Argument)
							? Argument
							: [Argument]
						: [],
				).catch(() => {});
			}

			// `_DevLogForward("channel-stub", "fire-and-forget ...")`
			// dropped here for the same IPC-saturation reason as the
			// success-case `tauri-invoke` forward above.
			return undefined as T;
		}

		const Stubs = StubChannels[this.ChannelName];

		// A stub entry only answers for the commands it names explicitly.
		// Commands absent from the stub object fall through to
		// route-prefix dispatch (or the `miss` forward below), so a
		// partially-stubbed channel like `process` still reaches
		// Mountain's real handlers for its non-stubbed methods.
		// Stub resolution precedes BOTH the per-route tier dispatch and
		// the Node-tier cocoon:request fallback below - a stub-listed
		// command is answered locally and never reaches Cocoon,
		// regardless of TierIPC.
		if (
			Stubs !== undefined &&
			Object.prototype.hasOwnProperty.call(Stubs, Command)
		) {
			_Trace("ipc", `stub:${this.ChannelName}.${Command}`);

			WarnStub(this.ChannelName, Command);

			const StubValue = Stubs[Command];

			return (StubValue !== undefined ? StubValue : undefined) as T;
		}

		if (!_DispatchAvailable(this.Dispatch)) {
			throw new IPCChannelError(
				this.ChannelName,

				`no Tauri IPC invoke available for '${Command}' (Mountain backend unreachable)`,
			);
		}

		if (this.RoutePrefix) {
			const MountainMethod = `${this.RoutePrefix}:${Command}`;

			const Params =
				Argument !== undefined
					? Array.isArray(Argument)
						? Argument
						: [Argument]
					: [];

			// Per-subsystem Node track: bypass Mountain entirely and route
			// straight to Cocoon. Triggered when either the global `_TierIPC`
			// or the per-subsystem tier for this RoutePrefix resolves to
			// "Node" (TIER-SYSTEM Step 4b).
			const _EffectiveTier = _ResolveTierForRoute(this.RoutePrefix);

			if (
				_EffectiveTier === "WebSocket" &&
				_TierWebSocket !== "Disabled" &&
				MistWS.IsAvailable()
			) {
				try {
					return (await MistWS.invoke(MountainMethod, Params)) as T;
				} catch (WSError) {
					// Global Node tier: a Mountain re-dispatch would
					// violate the Node-only contract - propagate.
					if (_TierIPC === "Node") {
						_Trace("mist-ws", `error:${MountainMethod}`);

						throw WSError;
					}

					// Otherwise the call re-dispatches to Mountain below -
					// trace so the double-dispatch is visible.
					_Trace("mist-ws", `fallback-to-mountain:${MountainMethod}`);
				}
			}

			if (_EffectiveTier === "Node") {
				// `_InvokeViaNode` rejects with `CancelledError` for a cancelled
				// request and with the real failure otherwise; neither degrades
				// to an empty ack.
				return (await _InvokeViaNode(
					this.Dispatch,

					MountainMethod,

					Params,

					Abandonment,
				)) as T;
			}

			try {
				const Result = await _TimedTrace("ipc", MountainMethod, () =>
					this.Dispatch.Request(
						MountainMethod,

						Params,

						Abandonment,
					),
				);

				// NodeDeferred: Mountain answered but had no handler
				// (strictly `undefined` - `null` is a legitimate Mountain
				// result and must NOT fall back). Fall through to Cocoon.
				if (Result === undefined && _EffectiveTier === "NodeDeferred") {
					_Trace("ipc", `nodeDeferred:${MountainMethod}`);

					return (await _InvokeViaNode(
						this.Dispatch,

						MountainMethod,

						Params,
					)) as T;
				}

				if (
					FileSystemChannels.has(this.ChannelName) &&
					(Command === "readFile" || Command === "read")
				) {
					const Raw = Result as
						| { buffer: string | number[]; bytesRead?: number }
						| number[]
						| null
						| undefined;

					if (Raw !== null && Raw !== undefined) {
						const Bytes = DecodeWireBytes(
							Array.isArray(Raw)
								? Raw
								: (Raw as { buffer?: unknown }).buffer,
						);

						if (Bytes !== null) {
							// fd-based `read` (DiskFileSystemProviderClient.read)
							// destructures a `[VSBuffer, bytesRead]` tuple and
							// copies `bytes.buffer.slice(0, bytesRead)` into its
							// own buffer. `readFile` destructures `{ buffer }`.
							if (Command === "read") {
								const BytesRead =
									!Array.isArray(Raw) &&
									typeof (Raw as { bytesRead?: unknown })
										.bytesRead === "number"
										? (Raw as { bytesRead: number })
												.bytesRead
										: Bytes.byteLength;

								return [
									{
										buffer: Bytes,

										byteLength: Bytes.byteLength,
									},

									BytesRead,
								] as unknown as T;
							}

							return {
								buffer: Bytes,

								byteLength: Bytes.byteLength,
							} as unknown as T;
						}
					}
				}

				return Result as T;
			} catch (RawError) {
				if (
					FileSystemChannels.has(this.ChannelName) &&
					FileSystemThrowCommands.has(Command)
				) {
					// One classifier (`IPC/FileSystemError`) owns the VS Code
					// `FileSystemProviderError` token names so `mkdirp` /
					// `validateWriteFile` recognise a missing path.
					throw MarkFileSystemError(RawError);
				}

				_Trace("ipc", `error:${this.ChannelName}.${Command}`);

				// NodeDeferred: a Mountain error counts as a miss -
				// fall through to Cocoon instead of surfacing it.
				if (_EffectiveTier === "NodeDeferred") {
					_Trace("ipc", `nodeDeferred:${MountainMethod}`);

					return (await _InvokeViaNode(
						this.Dispatch,

						MountainMethod,

						Params,
					)) as T;
				}

				// Rethrow so callers expecting concrete shapes (arrays,
				// tuples) see a rejected promise instead of `undefined`
				// seeping into `.map`/`.forEach`. The workbench's channel
				// clients handle rejection; known undefined-intolerant
				// callers are covered by StubChannels above.
				throw RawError;
			}
		}

		// NodeDeferred: no Mountain route, no stub, but Cocoon may have a
		// handler. Forward through the cocoon:request bridge so the Node.js
		// extension host can service it; a failed fallback rejects explicitly.
		// Also honours per-subsystem tiers so e.g. `tasks` / `auth` channels
		// (whose defaults are "Node") attempt the Cocoon path even when the
		// global `_TierIPC` is "Mountain" (TIER-SYSTEM Step 4b).
		const _NoRouteTier = _ResolveTierForRoute(this.ChannelName);

		if (
			_TierIPC === "NodeDeferred" ||
			_TierIPC === "Node" ||
			_NoRouteTier === "Node" ||
			_NoRouteTier === "NodeDeferred"
		) {
			const NodeMethod = `${this.ChannelName}:${Command}`;

			// A Node fallback failure rejects with the real error (or
			// `CancelledError`) instead of resolving `undefined`.
			return (await _InvokeViaNode(
				this.Dispatch,

				NodeMethod,

				Argument !== undefined
					? Array.isArray(Argument)
						? Argument
						: [Argument]
					: [],

				Abandonment,
			)) as T;
		}

		_Trace("ipc", `unknown:${this.ChannelName}.${Command}`);

		_DevLogForward(
			"channel-stub",

			`miss channel=${this.ChannelName} cmd=${Command} (no route, no stub)`,
		);

		throw new IPCChannelError(
			this.ChannelName,

			`no route and no stub for method '${Command}'`,
		);
	}

	/** Subscribe to `Event`: bridged Tauri events, `readFileStream` reads, or a no-op disposable. */
	listen<T>(Event: string, Argument?: unknown): VSCodeEvent<T> {
		_Trace("ipc", `listen:${this.ChannelName}.${Event}`);

		// Channel-event subscriptions that route through Tauri's event
		// system - see `../IPC/ChannelEvent.js`. The `Disposed` flag
		// makes a dispose() issued BEFORE the async `listen()` resolves
		// still unhook deterministically: the resolution callback checks
		// the flag and immediately unlistens instead of leaking the
		// subscription.
		const SkyEventBridge = ChannelEventBridge[this.ChannelName]?.[Event];

		// Legacy `sky://` bridge: active only when the resolved Route selects it
		// (`SelectTransport(Route).LegacyEvents` - the legacy `Sky` workbench or an
		// explicit `TauriEvents` route). Vanilla workbench routes (`Static`/`Bundled`)
		// retire it; the miss is traced, never silent.
		if (
			SkyEventBridge &&
			!Transport.LegacyEvents &&
			this.Dispatch.Listen === undefined
		) {
			_Trace(
				"ipc",

				`legacy-events-retired:${this.ChannelName}.${Event}`,
			);

			return (() => ({ dispose: () => {} })) as unknown as VSCodeEvent<T>;
		}

		if (SkyEventBridge && this.Dispatch.Listen) {
			return ((Listener: (Payload: unknown) => void) => {
				const Subscription = this.Dispatch.Listen!(
					SkyEventBridge.Channel,

					(Payload) => {
						// Pass the subscription argument so reshapers can
						// filter per-watcher/session (file changes).
						const Mapped = SkyEventBridge.Map
							? SkyEventBridge.Map(Payload, Argument)
							: Payload;

						if (Mapped !== undefined) Listener(Mapped);
					},
				);

				return {
					dispose: () => {
						Subscription.dispose();
					},
				};
			}) as unknown as VSCodeEvent<T>;
		}

		if (SkyEventBridge) {
			return ((Listener: (Payload: unknown) => void) => {
				let Disposed = false;

				let Unlisten: (() => void) | null = null;

				import("@tauri-apps/api/event")
					.then(({ listen }) => {
						if (Disposed) return;

						return listen(SkyEventBridge.Channel, (TauriEvent) => {
							// Pass the subscription argument so reshapers can
							// filter per-watcher/session (file changes).
							const Mapped = SkyEventBridge.Map
								? SkyEventBridge.Map(
										TauriEvent.payload,

										Argument,
									)
								: TauriEvent.payload;

							if (Mapped !== undefined) Listener(Mapped);
						});
					})
					.then((Result) => {
						if (typeof Result === "function") {
							if (Disposed) Result();
							else Unlisten = Result;
						}
					})
					.catch((Err) => {
						WarnFailure(`listen:${this.ChannelName}.${Event}`, Err);
					});

				return {
					dispose: () => {
						Disposed = true;

						Unlisten?.();
					},
				};
			}) as unknown as VSCodeEvent<T>;
		}

		if (
			FileSystemChannels.has(this.ChannelName) &&
			Event === "readFileStream"
		) {
			return ((Listener: (DataOrErrorOrEnd: unknown) => void) => {
				const Params =
					Argument !== undefined
						? Array.isArray(Argument)
							? Argument
							: [Argument]
						: [];

				// `DiskFileSystemProviderClient` discriminates data chunks
				// from errors via `instanceof VSBuffer`, so the wrap MUST
				// use the workbench's own class from `__CEL_SERVICES__` -
				// a separately-imported module copy fails the instanceof
				// and every chunk lands in the error branch ("Unknown
				// (FileSystemError)"), killing every editor file open.
				const ResolveVSBuffer = async (): Promise<{
					wrap(buffer: Uint8Array): unknown;
				}> => {
					const Exposed = (globalThis as any).__CEL_SERVICES__
						?.VSBuffer;

					if (Exposed?.wrap) return Exposed;

					// Computed specifier: the Rest `out/` tree is outside Wind's
					// `rootDir`, so TypeScript must not follow the import.
					const RestOut =
						"../../../Rest/Target/Microsoft/VSCode/out/vs/base";

					const Module = (await import(
						/* @vite-ignore */
						`${RestOut}/common/buffer.js`
					)) as {
						VSBuffer: { wrap(buffer: Uint8Array): unknown };
					};

					return Module.VSBuffer;
				};

				Promise.all([
					ResolveVSBuffer(),

					this.Dispatch.Request(
						`${this.RoutePrefix}:readFile`,

						Params,

						{},
					),
				])
					.then(([VSBuffer, Result]) => {
						const Raw = Result as
							| { buffer: string | number[] }
							| number[]
							| null
							| undefined;

						if (Raw !== null && Raw !== undefined) {
							const Bytes = DecodeWireBytes(
								Array.isArray(Raw)
									? Raw
									: (Raw as { buffer?: unknown }).buffer,
							);

							if (Bytes !== null) {
								Listener(VSBuffer.wrap(Bytes));
							}
						}

						Listener("end" as unknown);
					})
					.catch((Err) => {
						Listener(Err);
					});

				return { dispose: () => {} };
			}) as unknown as VSCodeEvent<T>;
		}

		_Trace("ipc", `listen-miss:${this.ChannelName}.${Event}`);

		return (() => ({ dispose: () => {} })) as unknown as VSCodeEvent<T>;
	}
}

// ============================================================================
// TauriMainProcessService - implements IMainProcessService
// ============================================================================

/** Main-process channel service: caches one `TauriChannel` per requested name. */
export class TauriMainProcessService {
	declare readonly _serviceBrand: undefined;

	/** Channels created by `getChannel`, keyed by name. */
	private readonly Channels = new Map<string, TauriChannel>();

	/** The request boundary: Tauri invoke by default, gRPC when constructed with a GrpcChannelClient dispatch. */
	private readonly Dispatch: MountainDispatch;

	/** Trace the window id and, when the build-time `Gate.IsEnabled` (`__LandTier_Shim__` define not `None`), load SwallowMap defaults and start the async shim modules. */
	constructor(_WindowId: number, Dispatch?: MountainDispatch) {
		this.Dispatch = Dispatch ?? new TauriMountainDispatch();

		_Trace("ipc", `TauriMainProcessService:window=${_WindowId}`);

		// ── Shim activation - gated at build time by the TierShim define ──
		if (IsEnabled) {
			// Load SwallowMap defaults synchronously - must precede
			// any IPCInterceptor.decide() calls so rules are in place.
			SwallowMap.loadDefaults();

			// Async shim modules - activate DOM event interception
			// and async scheduling proxy (network is owned by Rest).
			import("../Shim/EventInterceptor.js").then((m) => m.default?.());

			import("../Shim/AsyncProxy.js").then((m) => m.default?.());

			// `quickInput:*` is declared Native/Wind by the generated
			// SwallowMap, so the shim swallows those calls before Mountain;
			// this handler answers them through `__CEL_SERVICES__.QuickInput`
			// instead of letting RedirectBus resolve them as `undefined`.
			import("../Shim/QuickInputRedirect.js").then((m) => m.default?.());
		}
	}

	/** Return the cached channel for `ChannelName`, creating it with `ResolveRoute`'s prefix on first use. */
	getChannel(ChannelName: string): IChannel {
		let Channel = this.Channels.get(ChannelName);

		if (!Channel) {
			const RoutePrefix = ResolveRoute(ChannelName);

			Channel = new TauriChannel(ChannelName, RoutePrefix, this.Dispatch);

			this.Channels.set(ChannelName, Channel);
		}

		return Channel;
	}

	/** Accept a server channel registration; this service never dispatches to it. */
	registerChannel(
		_ChannelName: string,

		_Channel: unknown,
	): void {}

	/** Drop every cached channel. */
	dispose(): void {
		this.Channels.clear();

		this.Dispatch.Dispose?.();
	}
}

/** Initialise the Mist WebSocket transport with `port` and `secret`. */
export function InitializeWebSocket(port: number, secret: string): void {
	MistWS.Initialize(port, secret);
}
