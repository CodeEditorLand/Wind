/** Wind `IMainProcessService` over `Vine.RendererService`. */

import type GrpcCallOptions from "./GrpcCallOptions.js";

import type GrpcChannel from "./GrpcChannel.js";

import type GrpcStreamHandlers from "./GrpcStreamHandlers.js";

import type GrpcStreamSession from "./GrpcStreamSession.js";

import type GrpcSubscription from "./GrpcSubscription.js";

import type GrpcTransportStrategy from "../Transport/GrpcTransportStrategy.js";

import type GrpcWatchEvent from "./GrpcWatchEvent.js";

export default interface Interface {
	readonly Strategy: GrpcTransportStrategy;

	readonly Endpoint: string;

	readonly ConnectionId: string;

	Call<T>(
		Method: string,

		Params?: unknown,

		Options?: GrpcCallOptions,
	): Promise<T>;

	Notify(Method: string, Params?: unknown): Promise<void>;

	Cancel(CorrelationIDOrIdentifier: string | number): Promise<void>;

	OpenStream(Handlers?: GrpcStreamHandlers): GrpcStreamSession;

	Watch(
		Filter: string,

		Handler: (Event: GrpcWatchEvent) => void,
	): GrpcSubscription;

	IdentifierOf(CorrelationID: string): number | undefined;

	CorrelationOf(Identifier: number): string | undefined;

	getChannel(ChannelName: string): GrpcChannel;

	registerChannel(ChannelName: string, Channel: unknown): void;

	dispose(): void;
}
