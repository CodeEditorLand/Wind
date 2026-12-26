/**
 * Build the Tauri-IPC-backed protocol carrying vanilla `VSBuffer` frames.
 */

import ChannelFrameCommand from "../Value/ChannelFrameCommand.js";

import ChannelFrameEvent from "../Value/ChannelFrameEvent.js";

import type ChannelInvoke from "../Type/ChannelInvoke.js";

import type TauriChannelOptions from "../Type/TauriChannelOptions.js";

import type TauriChannelProtocol from "../Type/TauriChannelProtocol.js";

import ToBytes from "./ToBytes.js";

import Trace from "./Trace.js";

import type VSBufferLike from "../Type/VSBufferLike.js";

export default (Options: TauriChannelOptions = {}): TauriChannelProtocol => {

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
};
