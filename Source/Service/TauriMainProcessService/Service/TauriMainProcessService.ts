/** Main-process channel service: caches one `TauriChannel` per requested name. */

import ResolveRoute from "../../../IPC/ChannelRoute.js";

import { IsEnabled } from "../../../Shim/Gate.js";

import SwallowMap from "../../../Shim/SwallowMap.js";

import type { MountainDispatch } from "../../../Transport/MountainDispatch.js";

import TauriMountainDispatch from "../Dispatch/TauriMountainDispatch.js";

import _Trace from "../../../Function/TraceMark.js";

import type IChannel from "../Type/IChannel.js";

import TauriChannel from "./TauriChannel.js";

export default class Class {
	declare readonly _serviceBrand: undefined;

	/** Channels created by `getChannel`, keyed by name. */
	private readonly Channels = new Map<string, TauriChannel>();

	/** The request boundary: Tauri invoke by default, gRPC when constructed with a gRPCChannelClient dispatch. */
	private readonly Dispatch: MountainDispatch;

	/** Trace the window id and, when the build-time `Gate.IsEnabled` (`__LandTier_Shim__` define not `None`), load SwallowMap defaults and start the async shim modules. */
	constructor(_WindowID: number, Dispatch?: MountainDispatch) {
		this.Dispatch = Dispatch ?? new TauriMountainDispatch();

		_Trace("ipc", `TauriMainProcessService:window=${_WindowID}`);

		// ── Shim activation - gated at build time by the TierShim define ──
		if (IsEnabled) {
			// Load SwallowMap defaults synchronously - must precede
			// any IPCInterceptor.decide() calls so rules are in place.
			SwallowMap.loadDefaults();

			// Async shim modules - activate DOM event interception
			// and async scheduling proxy (network is owned by Rest).
			import("../../../Shim/EventInterceptor.js").then((m) =>
				m.default?.(),
			);

			import("../../../Shim/AsyncProxy.js").then((m) => m.default?.());

			// `quickInput:*` is declared Native/Wind by the generated
			// SwallowMap, so the shim swallows those calls before Mountain;
			// this handler answers them through `__CEL_SERVICES__.QuickInput`
			// instead of letting RedirectBus resolve them as `undefined`.
			import("../../../Shim/QuickInputRedirect.js").then((m) =>
				m.default?.(),
			);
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
