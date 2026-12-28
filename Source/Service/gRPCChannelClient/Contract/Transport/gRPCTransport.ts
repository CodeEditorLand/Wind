/** Low-level RendererService transport (native HTTP/2 or gRPC-Web). */

import type gRPCBidiStream from "./gRPCBidiStream.js";

import type gRPCRequestOptions from "./gRPCRequestOptions.js";

import type gRPCServerStream from "./gRPCServerStream.js";

import type gRPCTransportStrategy from "./gRPCTransportStrategy.js";

import type gRPCUnaryResult from "./gRPCUnaryResult.js";

export default interface Interface {

	readonly Strategy: gRPCTransportStrategy;

	Unary(
		Path: string,

		Message: Uint8Array,

		Options?: gRPCRequestOptions,
	): Promise<gRPCUnaryResult>;

	Watch(
		Path: string,

		Message: Uint8Array,

		Handler: (Message: Uint8Array) => void,

		Options?: gRPCRequestOptions,
	): gRPCServerStream;

	OpenStream?(
		Path: string,

		Handler: (Message: Uint8Array) => void,

		Options?: gRPCRequestOptions,
	): gRPCBidiStream;

	Dispose(): void;
}
