/**
 * `IChannel` implementation dispatching one workbench channel through the tier and stub tables.
 *
 * ## Contract
 *
 * - `call(Command, Argument, CancellationToken)` answers stub-listed commands locally, then dispatches routed channels by `_ResolveTierForRoute(RoutePrefix)`: `Node` through `_InvokeViaNode` (`cocoon:request`), `WebSocket` through Mist when enabled, otherwise `MountainIPCInvoke`; `NodeDeferred` keeps Mountain first and falls back to Cocoon on `undefined`/error.
 * - A Mountain rejection whose text is the structured `IPC coverage unavailable: ...` gap from `ReactorCoverage::Dispatch::Unavailable` is thrown as a typed `CoverageUnavailableError` (fields parsed by `IPC/CoverageUnavailable`); other rejections keep the existing file-system classification and rethrow behavior, and `NodeDeferred` still falls back to Cocoon.
 * - Mountain-owned native prefixes (`nativeHost`, `window`, `nativeDialog`, `dialog`) are pinned to `"Mountain"` by `_ResolveTierForRoute` even when `TierIPC`/`TierNativeHost` is `"Node"`: `nativeHost:getEnvironmentPaths`, `nativeHost:showMessageBox`, `nativeHost:getOSProperties`, `nativeHost:getOSColorScheme`, `window:getZoom`/`setZoom` and native dialogs always reach Mountain's native handlers instead of being answered `null` by Cocoon. Application channels (search, terminal, tasks, auth, model, git, storage, ...) keep their Node routing.
 *
 * ## Limits
 *
 * - Native methods are never served by Cocoon; a missing Mountain handler rejects rather than resolving `null`.
 */

import { CapabilityDefault } from "@codeeditorland/common/Generated/FeatureCore/Capability.js";

import ResolveRestModuleBase from "../../../Function/Rest/ResolveRestModuleBase.js";

import ChannelEventBridge from "../../../IPC/ChannelEvent.js";

import StubChannels from "../../../IPC/ChannelStub.js";

import { CoverageUnavailableOf } from "../../../IPC/CoverageUnavailable.js";

import { MarkFileSystemError } from "../../../IPC/FileSystemError.js";

import type { MountainDispatch } from "../../../Transport/MountainDispatch.js";

import IPCChannelError from "../../../Types/Error/IPCChannelError.js";

import type { Cancellation, CancellationTokenLike } from "../../Correlation.js";

import * as MistWS from "../../MistWebSocketTransport.js";

import FileSystemChannels from "../Channel/FileSystemChannels.js";

import FileSystemThrowCommands from "../Channel/FileSystemThrowCommands.js";

import FireAndForgetChannels from "../Channel/FireAndForgetChannels.js";

import _InvokeViaNode from "../Dispatch/_InvokeViaNode.js";

import DecodeWireBytes from "../Dispatch/DecodeWireBytes.js";

import TauriMountainDispatch from "../Dispatch/TauriMountainDispatch.js";

import _DispatchAvailable from "../Tier/_DispatchAvailable.js";

import _ResolveTierForRoute from "../Tier/_ResolveTierForRoute.js";

import _TierIPC from "../Tier/_TierIPC.js";

import _TierWebSocket from "../Tier/_TierWebSocket.js";

import _DevLogForward from "../Trace/_DevLogForward.js";

import _TimedTrace from "../Trace/_TimedTrace.js";

import _Trace from "../../../Function/TraceMark.js";

import WarnFailure from "../Trace/WarnFailure.js";

import WarnStub from "../Trace/WarnStub.js";

import type IChannel from "../Type/IChannel.js";

import type VSCodeEvent from "../Type/VSCodeEvent.js";

export default class Class implements IChannel {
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
				_TierWebSocket !== CapabilityDefault.WebSocket &&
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

						Abandonment,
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
				// Mountain's ReactorCoverage fallback returns a structured
				// string naming the routing decision; expose it as a typed
				// error instead of an opaque rejection. A non-matching error
				// keeps the existing file-system classification and rethrow.
				const CoverageError = CoverageUnavailableOf(RawError);

				if (
					FileSystemChannels.has(this.ChannelName) &&
					FileSystemThrowCommands.has(Command)
				) {
					// One classifier (`IPC/FileSystemError`) owns the VS Code
					// `FileSystemProviderError` token names so `mkdirp` /
					// `validateWriteFile` recognise a missing path.
					throw CoverageError ?? MarkFileSystemError(RawError);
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

						Abandonment,
					)) as T;
				}

				// Rethrow so callers expecting concrete shapes (arrays,
				// tuples) see a rejected promise instead of `undefined`
				// seeping into `.map`/`.forEach`. The workbench's channel
				// clients handle rejection; known undefined-intolerant
				// callers are covered by StubChannels above.
				throw CoverageError ?? RawError;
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
			// A Node fallback failure rejects with the real error (or
			// `CancelledError`) instead of resolving `undefined`.
			return (await _InvokeViaNode(
				this.Dispatch,

				`${this.ChannelName}:${Command}`,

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

		// Channel events route through the dispatch bridge when it exposes
		// `Listen`; otherwise fall through to Tauri's event API. Never replace
		// a live subscription with a silent no-op.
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
					// `rootDir`, so TypeScript must not follow the import. The
					// runtime base is the webview `/Static/Application/vs/base`
					// mount or the repository layout under Node.
					const RestBase = ResolveRestModuleBase();

					const Module = (await import(
						/* @vite-ignore */
						`${RestBase}/common/buffer.js`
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
