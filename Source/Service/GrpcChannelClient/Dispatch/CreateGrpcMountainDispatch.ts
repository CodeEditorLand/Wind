/** Adapt a gRPC client to the `MountainDispatch` seam. */

import type GrpcCallOptions from "../Contract/Channel/GrpcCallOptions.js";

import type GrpcChannelClient from "../Contract/Channel/GrpcChannelClient.js";

import type {
	MountainDispatch,
	MountainDispatchOptions,
	MountainDispatchSubscription,
} from "../../../Transport/MountainDispatch.js";

import type { CancellationTokenLike } from "../../Correlation.js";

export default (Client: GrpcChannelClient): MountainDispatch => {
	const ToOptions = (Options: MountainDispatchOptions): GrpcCallOptions => {
		const Out: {
			Signal?: AbortSignal;

			Token?: CancellationTokenLike;

			TimeoutMs?: number;
		} = {};

		if (Options.Signal !== undefined) Out.Signal = Options.Signal;

		if (Options.Token !== undefined) Out.Token = Options.Token;

		if (Options.TimeoutMs !== undefined) Out.TimeoutMs = Options.TimeoutMs;

		return Out;
	};

	return {
		Available: () => true,

		Dispose: () => Client.dispose(),

		Listen: (
			Event: string,

			Handler: (Payload: unknown) => void,
		): MountainDispatchSubscription => {
			const Subscription = Client.Watch(Event, (WatchEvent) =>
				Handler(WatchEvent.Payload),
			);

			return { dispose: () => Subscription.dispose() };
		},

		Notify: (Method: string, Params: unknown[] = []) =>
			Client.Notify(Method, Params),

		Request: <T = unknown>(
			Method: string,

			Params: unknown[],

			Options: MountainDispatchOptions = {},
		): Promise<T> => Client.Call<T>(Method, Params, ToOptions(Options)),
	};
};
