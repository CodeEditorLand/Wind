/** A multiplexed `RendererService.OpenStream` session. */

import type gRPCCallOptions from "./gRPCCallOptions.js";

export default interface Interface {

	/** Last server-assigned channel id observed on this stream (`0` before the first frame). */
	readonly ChannelID: number;

	Call<T>(
		Method: string,

		Params?: unknown,

		Options?: gRPCCallOptions,
	): Promise<T>;

	Notify(Method: string, Params?: unknown): Promise<void>;

	Cancel(CorrelationID: string): void;

	Dispose(): void;
}
