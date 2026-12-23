/**
 * # Wind/Source/Service/TauriChannelClient.ts: R5 renderer `IMainProcessService` over Tauri IPC binary framing.
 *
 * @module Service/TauriChannelClient
 *
 * ## Contract
 *
 * - `ChannelFrameCommand` / `ChannelFrameEvent` are both
 *   `"MountainChannelFrame"`: the renderer sends one framed `VSBuffer` message
 *   as `invoke("MountainChannelFrame", { frame: number[] })`; Mountain replies
 *   with `{ frame?: number[] }` (or pushes frames through the
 *   `"MountainChannelFrame"` Tauri event `{ frame: number[] }`).
 * - `CreateTauriChannelProtocol(Options)` returns an `IProtocol`-shaped object
 *   (`send(message)`, `onMessage(listener)`, `dispose()`) carrying vanilla
 *   `VSBuffer` frames: `send` invokes `ChannelFrameCommand` with
 *   `frame: Array.from(message.buffer)`; a returned `{ frame }` and every
 *   pushed event frame are delivered to listeners as `VSBuffer`-shaped
 *   messages. Invoke/listen failures are traced with `performance.mark`, never
 *   thrown into the caller.
 * - `CreateTauriChannelClient(Options)` dynamically imports the vanilla
 *   `IPCClient` and `VSBuffer` from Rest's compiled tree and returns
 *   `{ getChannel(name), registerChannel(name, channel), dispose(), protocol }`:
 *   the renderer `IMainProcessService`/`ChannelClient` over the Tauri IPC
 *   binary framing, used by vanilla workbench routes (`Route.Transport =
 *   TauriIPC|TauriChannel`, `Workbench != Sky`).
 * - `MUST` select this renderer only through `SelectTransport(Route)`:
 *   `MainProcessService === "TauriChannelClient"`; the legacy `Sky` workbench
 *   keeps `TauriMainProcessService` and `TauriEvents` keeps the legacy bridge.
 * - `MUST` preserve the vanilla wire format: the first frame is the serialized
 *   client `ctx`, followed by `ChannelClient` request frames and
 *   `ChannelServer` response/event frames (`ipc.js` `RequestType`/`ResponseType`
 *   VQL serialization) - no Wind-private framing.
 *
 * ## Limits
 *
 * - Mountain's R5 branch must implement the matching `MountainChannelFrame`
 *   Tauri command and event; this module defines and tests the renderer half
 *   against a fake Mountain server using the vanilla `ChannelServer`.
 * - `Invoke`/`Listen` default to `window.__TAURI__.core.invoke` and
 *   `@tauri-apps/api/event` `listen`; a host without Tauri leaves calls pending
 *   (traced), never rejects the renderer boot.
 */

import type { TransportSelection } from "../Configuration/Route.js";

/** Tauri invoke command and push event carrying one framed IPC message. */
export const ChannelFrameCommand = "MountainChannelFrame";

/** Tauri event name for server-pushed framed IPC messages. */
export const ChannelFrameEvent = "MountainChannelFrame";

/** Tauri invoke signature this module needs. */
export type ChannelInvoke = (
	Command: string,

	Args?: Record<string, unknown>,
) => Promise<unknown>;

/** Tauri event listen signature this module needs. */
export type ChannelListen = (
	Event: string,

	Handler: (Event: { payload: unknown }) => void,
) => Promise<() => void>;

/** Options for the renderer protocol/client. */
export interface TauriChannelOptions {
	readonly Invoke?: ChannelInvoke | undefined;

	readonly Listen?: ChannelListen | undefined;

	/**
	 * Wrap received frame bytes into the message object handed to protocol
	 * listeners. `CreateTauriChannelClient` passes Rest's real `VSBuffer.wrap`
	 * (the vanilla `ChannelClient` needs `slice`); the bare protocol defaults to
	 * a `{ buffer, byteLength }` object.
	 */
	readonly Wrap?: ((Bytes: Uint8Array) => VSBufferLike) | undefined;
}

/** Structural `VSBuffer` shape from Rest's compiled `buffer.js`. */
export interface VSBufferLike {
	readonly buffer: Uint8Array;

	readonly byteLength: number;
}

/** Structural `IProtocol` shape expected by vanilla `IPCClient`/`ChannelClient`. */
export interface TauriChannelProtocol {
	send(Message: VSBufferLike): void;

	onMessage(Listener: (Message: VSBufferLike) => void): { dispose(): void };

	dispose(): void;
}

/** Structural `IChannel` returned by the vanilla `ChannelClient`. */
export interface TauriChannelHandle {
	call<T>(
		Command: string,

		Argument?: unknown,

		CancellationToken?: unknown,
	): Promise<T>;

	listen<T>(
		Event: string,

		Argument?: unknown,
	): (Listener: (Event: T) => void) => { dispose(): void };
}

/** Renderer `IMainProcessService` over the Tauri IPC binary framing. */
export interface TauriChannelClient {
	getChannel(ChannelName: string): TauriChannelHandle;

	registerChannel(ChannelName: string, Channel: unknown): void;

	dispose(): void;

	readonly protocol: TauriChannelProtocol;
}

function Trace(Tag: string, Message: string): void {
	try {
		performance.mark(`land:${Tag}:${Message}`);
	} catch {}
}

/** Convert a frame payload (`number[]`) to a `Uint8Array`, or `null` when malformed. */
function ToBytes(Frame: unknown): Uint8Array | null {
	if (!Array.isArray(Frame)) return null;

	for (const Byte of Frame) {
		if (typeof Byte !== "number" || Byte < 0 || Byte > 255) return null;
	}

	return Uint8Array.from(Frame as number[]);
}

/**
 * Build the Tauri-IPC-backed protocol carrying vanilla `VSBuffer` frames.
 */
export function CreateTauriChannelProtocol(
	Options: TauriChannelOptions = {},
): TauriChannelProtocol {
	const Listeners = new Set<(Message: VSBufferLike) => void>();

	let Disposed = false;

	let Unlisten: (() => void) | undefined;

	const Wrap =
		Options.Wrap ??
		((Bytes: Uint8Array): VSBufferLike => ({
			buffer: Bytes,

			byteLength: Bytes.byteLength,
		}));

	const Deliver = (Bytes: Uint8Array): void => {
		const Message = Wrap(Bytes);

		for (const Listener of Listeners) Listener(Message);
	};

	const Invoke =
		Options.Invoke ??
		((): ChannelInvoke | undefined => {
			const Internals = (globalThis as any).window?.__TAURI_INTERNALS__;

			const Invoke =
				(globalThis as any).window?.__TAURI__?.core?.invoke ??
				(globalThis as any).window?.__TAURI__?.invoke ??
				Internals?.invoke;

			return typeof Invoke === "function" ? Invoke : undefined;
		})();

	// Subscribe to server-pushed frames when a Tauri listen is reachable.
	const Listen =
		Options.Listen ??
		(async (
			Event: string,

			Handler: (Event: { payload: unknown }) => void,
		) => {
			const { listen } = await import("@tauri-apps/api/event");

			return listen(Event, Handler as any);
		});

	if (Invoke !== undefined) {
		void Listen(ChannelFrameEvent, ({ payload }) => {
			const Bytes = ToBytes((payload as { frame?: unknown })?.frame);

			if (Bytes !== null) Deliver(Bytes);
		})
			.then((Release) => {
				if (Disposed) Release();
				else Unlisten = Release;
			})
			.catch((Failure) =>
				Trace("channel-frame", `listen-error:${String(Failure)}`),
			);
	}

	return {
		dispose(): void {
			if (Disposed) return;

			Disposed = true;

			Unlisten?.();

			Unlisten = undefined;

			Listeners.clear();
		},

		onMessage(Listener: (Message: VSBufferLike) => void): {
			dispose(): void;
		} {
			Listeners.add(Listener);

			return {
				dispose: () => {
					Listeners.delete(Listener);
				},
			};
		},

		send(Message: VSBufferLike): void {
			if (Disposed) return;

			if (Invoke === undefined) {
				Trace("channel-frame", "missing-invoke");

				return;
			}

			void Invoke(ChannelFrameCommand, {
				frame: Array.from(Message.buffer),
			})
				.then((Reply) => {
					const Bytes = ToBytes(
						(Reply as { frame?: unknown })?.frame,
					);

					if (Bytes !== null && !Disposed) Deliver(Bytes);
				})
				.catch((Failure) =>
					Trace("channel-frame", `invoke-error:${String(Failure)}`),
				);
		},
	};
}

/**
 * Build the renderer `IMainProcessService`/`ChannelClient` over the Tauri IPC
 * binary framing, reusing vanilla `IPCClient`/`VSBuffer` from Rest.
 */
export async function CreateTauriChannelClient(
	Options: TauriChannelOptions = {},
): Promise<TauriChannelClient> {
	// The Rest `out/` tree is generated and outside Wind's `rootDir`; a computed
	// specifier keeps the TypeScript program from following it (TS6059/TS6307)
	// while the runtime resolves the same path.
	const RestOut = "../../../Rest/Target/Microsoft/VSCode/out/vs/base";

	const { VSBuffer } = (await import(
		/* @vite-ignore */
		`${RestOut}/common/buffer.js`
	)) as {
		VSBuffer: { wrap(Bytes: Uint8Array): VSBufferLike };
	};

	const Protocol = CreateTauriChannelProtocol({
		...Options,

		Wrap: (Bytes: Uint8Array) => VSBuffer.wrap(Bytes),
	});

	const { IPCClient } = (await import(
		/* @vite-ignore */
		`${RestOut}/parts/ipc/common/ipc.js`
	)) as { IPCClient: new (Protocol: unknown, Context: unknown) => any };

	const Client = new IPCClient(Protocol, "renderer");

	return {
		dispose: () => {
			try {
				Client.dispose();
			} finally {
				Protocol.dispose();
			}
		},

		getChannel: (ChannelName: string) =>
			Client.getChannel(ChannelName) as TauriChannelHandle,

		protocol: Protocol,

		registerChannel: (ChannelName: string, Channel: unknown) =>
			Client.registerChannel(ChannelName, Channel),
	};
}

/**
 * Resolve the renderer `IMainProcessService` factory for a route selection:
 * `TauriChannelClient` (R5) for vanilla workbench routes, the legacy bridge
 * for `Sky`/`TauriEvents`, `GrpcChannelClient` for `VineGRPC`/`VineGRPCWeb`,
 * and `null` when Wind is not the renderer transport.
 */
export function MainProcessServiceFactory(
	Selection: TransportSelection,
):
	| "TauriChannelClient"
	| "TauriMainProcessService"
	| "GrpcChannelClient"
	| null {
	return Selection.MainProcessService === "None"
		? null
		: Selection.MainProcessService;
}
