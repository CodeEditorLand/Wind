/** A multiplexed `RendererService.OpenStream` session. */

import type GrpcCallOptions from "./GrpcCallOptions.js";

export default interface Interface {
	/** Last server-assigned channel id observed on this stream (`0` before the first frame). */
	readonly ChannelId: number;

	Call<T>(
		Method: string,

		Params?: unknown,

		Options?: GrpcCallOptions,
	): Promise<T>;

	Notify(Method: string, Params?: unknown): Promise<void>;

	Cancel(CorrelationID: string): void;

	Dispose(): void;
}
