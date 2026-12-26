/** Error carrying a `GenericResponse.error` payload. */

import type { RPCError } from "../../../Transport/Codec.js";

export default class Class extends Error {

	/** JSON-RPC code from `RPCError.Code`. */
	readonly Code: number;

	/** JSON-serialized error data. */
	readonly Data: Uint8Array;

	constructor(Error: RPCError) {
		super(`Renderer:Remote:${Error.Code}:${Error.Message}`);

		this.name = "RendererRpcError";

		this.Code = Error.Code;

		this.Data = Error.Data;
	}
}
