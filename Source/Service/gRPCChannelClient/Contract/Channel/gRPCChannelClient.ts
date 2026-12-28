/** Wind `IMainProcessService` over `Vine.RendererService`. */

import type gRPCCallOptions from "./gRPCCallOptions.js";

import type gRPCChannel from "./gRPCChannel.js";

import type gRPCStreamHandlers from "./gRPCStreamHandlers.js";

import type gRPCStreamSession from "./gRPCStreamSession.js";

import type gRPCSubscription from "./gRPCSubscription.js";

import type gRPCTransportStrategy from "../Transport/gRPCTransportStrategy.js";

import type gRPCWatchEvent from "./gRPCWatchEvent.js";

export default interface Interface {

	readonly Strategy: gRPCTransportStrategy;

	readonly Endpoint: string;

	readonly ConnectionID: string;

	Call<T>(
		Method: string,

		Params?: unknown,

		Options?: gRPCCallOptions,
	): Promise<T>;

	Notify(Method: string, Params?: unknown): Promise<void>;

	Cancel(CorrelationIDOrIdentifier: string | number): Promise<void>;

	OpenStream(Handlers?: gRPCStreamHandlers): gRPCStreamSession;

	Watch(
		Filter: string,

		Handler: (Event: gRPCWatchEvent) => void,
	): gRPCSubscription;

	IdentifierOf(CorrelationID: string): number | undefined;

	CorrelationOf(Identifier: number): string | undefined;

	getChannel(ChannelName: string): gRPCChannel;

	registerChannel(ChannelName: string, Channel: unknown): void;

	dispose(): void;
}
