/**
 * # Wind/Source/Service/TauriChannelClient/Function/CreateTauriChannelProtocol.ts:
 * Tauri-IPC-backed protocol carrying vanilla `VSBuffer` frames.
 *
 * ## Contract
 *
 * - `send(Message)` copies the frame bytes and queues them for the current
 *   turn; a microtask seals the turn's frames into one invoke. One frame is
 *   sent on the legacy `{ frame: number[] }` wire; two or more frames are sent
 *   as one compact `{ batch: string }` invoke (base64 of big-endian
 *   length-prefixed concatenated frames, `EncodeFrameBatch`).
 * - `MUST` preserve frame order: pending frames flush in `send` order, a turn
 *   over a batch bound is sealed and invoked before the next frame is queued,
 *   and sealed batches are invoked in FIFO order.
 * - `MUST` keep replies and pushed events in order: an invoke reply `{ frame }`
 *   or `{ batch }` delivers its frames in order, and server-pushed
 *   `MountainChannelFrame` event frames deliver as they arrive.
 * - `MUST` bound outbound state with the authored Transport Policy limits:
 *   at most `TAURI_COALESCE_MAX_ITEMS` pending frames and
 *   `TAURI_COALESCE_MAX_BYTES` pending bytes, at most
 *   `TAURI_OUTBOUND_QUEUE_CAPACITY` in-flight invokes, and a frame larger than
 *   the byte limit is refused. Refusal is explicit (`send` throws an `Error`
 *   with a `TauriChannel backpressure:` message after tracing) so the vanilla
 *   `ChannelClient` rejects the request instead of growing an unbounded queue.
 * - `dispose()` releases the listen handle, clears listeners and drops pending
 *   frames; in-flight replies that settle afterwards are not delivered.
 * - A host without an invoke traces `missing-invoke` and returns without
 *   throwing.
 *
 * ## Limits
 *
 * - A malformed reply frame or batch is ignored (traced for a malformed batch
 *   string); the protocol never throws from an invoke/listen callback.
 * - Coalescing is per microtask turn; frames sent in different turns are
 *   separate invokes and Mountain may process those concurrently, while frames
 *   within one batch are processed in arrival order.
 */

import {
	TAURI_COALESCE_MAX_BYTES,
	TAURI_COALESCE_MAX_ITEMS,
	TAURI_OUTBOUND_QUEUE_CAPACITY,
} from "@codeeditorland/common/Generated/TransportPolicy/Constants.js";

import type ChannelInvoke from "../Type/ChannelInvoke.js";

import type TauriChannelOptions from "../Type/TauriChannelOptions.js";

import type TauriChannelProtocol from "../Type/TauriChannelProtocol.js";

import type VSBufferLike from "../../../Types/Type/VSBufferLike.js";

import ChannelFrameCommand from "../Value/ChannelFrameCommand.js";

import ChannelFrameEvent from "../Value/ChannelFrameEvent.js";

import DecodeFrameBatch from "./DecodeFrameBatch.js";

import EncodeFrameBatch from "./EncodeFrameBatch.js";

import ToBytes from "./ToBytes.js";

import Trace from "../../../Function/TraceMark.js";

interface SealedBatch {
	readonly Frames: Uint8Array[];

	readonly Bytes: number;
}

const MaxBatchItems = TAURI_COALESCE_MAX_ITEMS;

const MaxBatchBytes = TAURI_COALESCE_MAX_BYTES;

const MaxInFlight = TAURI_OUTBOUND_QUEUE_CAPACITY;

export default (Options: TauriChannelOptions = {}): TauriChannelProtocol => {
	const Listeners = new Set<(Message: VSBufferLike) => void>();

	let Disposed = false;

	let Unlisten: (() => void) | undefined;

	let PendingFrames: Uint8Array[] = [];

	let PendingBytes = 0;

	let Batches: SealedBatch[] = [];

	let InFlight = 0;

	let FlushScheduled = false;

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

	const QueuedFrames = (): number => {
		let Count = PendingFrames.length;

		for (const Batch of Batches) Count += Batch.Frames.length;

		return Count;
	};

	const QueuedBytes = (): number => {
		let Bytes = PendingBytes;

		for (const Batch of Batches) Bytes += Batch.Bytes;

		return Bytes;
	};

	const Refuse = (Reason: string): never => {
		Trace("channel-frame", `refused:${Reason}`);

		throw new Error(`TauriChannel backpressure: ${Reason}`);
	};

	const DeliverReply = (Reply: unknown): void => {
		if (Disposed) return;

		const Frame = ToBytes((Reply as { frame?: unknown } | null)?.frame);

		if (Frame !== null) Deliver(Frame);

		const RawBatch = (Reply as { batch?: unknown } | null)?.batch;

		if (RawBatch === undefined) return;

		const Batch = DecodeFrameBatch(RawBatch);

		if (Batch === null) {
			Trace("channel-frame", "malformed-batch-reply");

			return;
		}

		for (const ReplyFrame of Batch) {
			if (Disposed) return;

			Deliver(ReplyFrame);
		}
	};

	const Pump = (): void => {
		while (!Disposed && Batches.length > 0 && InFlight < MaxInFlight) {
			const Batch = Batches.shift()!;

			InFlight += 1;

			let Request: Promise<unknown>;

			try {
				const Args: Record<string, unknown> =
					Batch.Frames.length === 1
						? { frame: Array.from(Batch.Frames[0]!) }
						: { batch: EncodeFrameBatch(Batch.Frames) };

				Request = Promise.resolve(Invoke(ChannelFrameCommand, Args));
			} catch (Failure) {
				InFlight -= 1;

				Trace("channel-frame", `invoke-error:${String(Failure)}`);

				continue;
			}

			Request.then((Reply) => {
				if (!Disposed) DeliverReply(Reply);
			})
				.catch((Failure) =>
					Trace("channel-frame", `invoke-error:${String(Failure)}`),
				)
				.finally(() => {
					InFlight -= 1;

					Pump();
				});
		}
	};

	const Seal = (): void => {
		if (PendingFrames.length === 0) return;

		Batches.push({ Bytes: PendingBytes, Frames: PendingFrames });

		PendingFrames = [];

		PendingBytes = 0;

		Pump();
	};

	const Schedule = (): void => {
		if (FlushScheduled) return;

		FlushScheduled = true;

		queueMicrotask(() => {
			FlushScheduled = false;

			Seal();
		});
	};

	return {
		dispose(): void {
			if (Disposed) return;

			Disposed = true;

			Unlisten?.();

			Unlisten = undefined;

			Listeners.clear();

			PendingFrames = [];

			PendingBytes = 0;

			Batches = [];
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

			const Length = Message.buffer.byteLength;

			if (Length > MaxBatchBytes) {
				Refuse(
					`frame of ${Length} bytes exceeds the ${MaxBatchBytes} byte Transport Policy batch limit`,
				);
			}

			if (
				QueuedFrames() + 1 > MaxBatchItems ||
				QueuedBytes() + Length > MaxBatchBytes
			) {
				Seal();

				if (
					QueuedFrames() + 1 > MaxBatchItems ||
					QueuedBytes() + Length > MaxBatchBytes
				) {
					Refuse(
						`outbound queue is full (${MaxBatchItems} frames / ${MaxBatchBytes} bytes pending)`,
					);
				}
			}

			const Frame = new Uint8Array(Message.buffer);

			PendingFrames.push(Frame);

			PendingBytes += Frame.byteLength;

			Schedule();
		},
	};
};
