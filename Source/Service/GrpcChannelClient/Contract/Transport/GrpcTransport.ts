/** Low-level RendererService transport (native HTTP/2 or gRPC-Web). */

import type GrpcBidiStream from "./GrpcBidiStream.js";

import type GrpcRequestOptions from "./GrpcRequestOptions.js";

import type GrpcServerStream from "./GrpcServerStream.js";

import type GrpcTransportStrategy from "./GrpcTransportStrategy.js";

import type GrpcUnaryResult from "./GrpcUnaryResult.js";

export default interface Interface {
	readonly Strategy: GrpcTransportStrategy;

	Unary(
		Path: string,

		Message: Uint8Array,

		Options?: GrpcRequestOptions,
	): Promise<GrpcUnaryResult>;

	Watch(
		Path: string,

		Message: Uint8Array,

		Handler: (Message: Uint8Array) => void,

		Options?: GrpcRequestOptions,
	): GrpcServerStream;

	OpenStream?(
		Path: string,

		Handler: (Message: Uint8Array) => void,

		Options?: GrpcRequestOptions,
	): GrpcBidiStream;

	Dispose(): void;
}
