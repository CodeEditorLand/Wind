/** Structural Wind `IChannel` shape. */

import type gRPCChannelEvent from "./gRPCChannelEvent.js";

export default interface Interface {

	call<T>(
		Command: string,

		Argument?: unknown,

		CancellationToken?: unknown,
	): Promise<T>;

	listen<T>(Event: string, Argument?: unknown): gRPCChannelEvent<T>;
}
