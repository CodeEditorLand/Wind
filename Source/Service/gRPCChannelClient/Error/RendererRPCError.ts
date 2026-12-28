/** Error carrying a `GenericResponse.error` payload. */

import type { RPCError } from "../../../Transport/Codec.js";

import DecodeJSONValue from "../Support/DecodeJSONValue.js";

export default class Class extends Error {

	/** JSON-RPC code from `RPCError.Code`. */
	readonly Code: number;

	/** JSON-RPC message from `RPCError.Message`. */
	readonly Message: string;

	/** JSON-serialized error data. */
	readonly Data: Uint8Array;

	/** Decoded `Data` JSON when the payload was non-empty and valid JSON. */
	readonly DataJSON: unknown;

	/** Structured `data.detail` from Mountain's renderer error frame, when present. */
	readonly Detail: string | undefined;

	/** Structured `data.method` from Mountain's renderer error frame, when present. */
	readonly Method: string | undefined;

	constructor(Error: RPCError) {
		super(`Renderer:Remote:${Error.Code}:${Error.Message}`);

		this.name = "RendererRPCError";

		this.Code = Error.Code;

		this.Message = Error.Message;

		this.Data = Error.Data;

		let Decoded: unknown;

		if (Error.Data.length > 0) {
			try {
				Decoded = DecodeJSONValue(Error.Data);
			} catch {
				Decoded = undefined;
			}
		}

		this.DataJSON = Decoded;

		const Object =
			Decoded !== null && typeof Decoded === "object"
				? (Decoded as { detail?: unknown; method?: unknown })

				: undefined;

		this.Detail =
			typeof Object?.detail === "string" ? Object.detail : undefined;

		this.Method =
			typeof Object?.method === "string" ? Object.method : undefined;
	}
}
