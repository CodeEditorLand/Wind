/**
 * # Wind/Source/Transport/MountainDispatch.ts: the invoke seam behind Wind's `IMainProcessService`.
 *
 * @module Transport/MountainDispatch
 *
 * ## Contract
 *
 * - `MountainDispatch` is the one request boundary `TauriMainProcessService`
 *   uses to reach Mountain: `Request(Method, Params, Options?)` resolves the
 *   JSON result of one `MountainIPCInvoke`-shaped method call and rejects with
 *   the transport's error (or `CancelledError`) when the call fails.
 * - `MountainDispatchOptions` mirrors the cancellation sources of
 *   `Service/Correlation` (`Signal`, `Token`, `TimeoutMs`) structurally so the
 *   Transport layer does not depend on the Service layer; `Cancellation` from
 *   `Service/Correlation` is assignable to it.
 * - `Available()` reports whether the dispatch can send at all (a Tauri host
 *   exposing `invoke`, or a gRPC client with a reachable transport); the
 *   channel answers `IPCChannelError` before dispatching when it is `false`.
 * - `Notify(Method, Params)` is the optional fire-and-forget arm; `Listen`
 *   and `Dispose` let a dispatch own event subscriptions and teardown.
 * - `CreateTauriMountainDispatch()` builds the unchanged Tauri default
 *   (`MountainIPCInvoke` through the intercepted Tauri invoke);
 *   `CreateGrpcMountainDispatch(Client)` in `Service/GrpcChannelClient` builds
 *   the `RendererService.Call`/`Notify` arm so the route chooses invoke or
 *   gRPC without a second channel implementation.
 *
 * ## Limits
 *
 * - The seam abstracts only Mountain request/notification/event traffic;
 *   Cocoon's `cocoon:request` path is sent through the same `Request` method
 *   with method `cocoon:request`, and Mist's WebSocket tier stays in
 *   `TauriMainProcessService`.
 * - A dispatch does not own routing, stubs, tiers or file-system adaptation;
 *   those stay in `TauriMainProcessService` so both transports share them.
 *
 * Because: `TauriMainProcessService` already owns the channel routing and
 * result shaping; selecting invoke vs gRPC belongs one layer below it, at the
 * single request boundary.
 */

import type { CancellationTokenLike } from "../Service/Correlation.js";

/** Where a caller's abandonment can come from. */
export interface MountainDispatchOptions {
	readonly Signal?: AbortSignal;

	readonly Token?: CancellationTokenLike;

	readonly TimeoutMs?: number;
}

/** One event subscription returned by a dispatch. */
export interface MountainDispatchSubscription {
	dispose(): void;
}

/** The request boundary from Wind's channel bridge to Mountain. */
export interface MountainDispatch {
	/** Send one request and resolve its result. */
	Request<T = unknown>(
		Method: string,

		Params: unknown[],

		Options?: MountainDispatchOptions,
	): Promise<T>;

	/** Whether this dispatch can send requests right now. */
	Available?(): boolean;

	/** Fire-and-forget notification (when the transport has one). */
	Notify?(Method: string, Params?: unknown[]): Promise<void>;

	/** Subscribe to one event channel (when the transport has one). */
	Listen?(
		Event: string,

		Handler: (Payload: unknown) => void,
	): MountainDispatchSubscription;

	/** Release transport resources. */
	Dispose?(): void;
}
