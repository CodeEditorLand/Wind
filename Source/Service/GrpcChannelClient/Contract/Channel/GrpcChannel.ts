/** Structural Wind `IChannel` shape. */

import type GrpcChannelEvent from "./GrpcChannelEvent.js";

export default interface Interface {
	call<T>(
		Command: string,

		Argument?: unknown,

		CancellationToken?: unknown,
	): Promise<T>;

	listen<T>(Event: string, Argument?: unknown): GrpcChannelEvent<T>;
}
