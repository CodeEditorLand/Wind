/** One `Vine.GenericResponse`. */

import type RPCError from "./RPCError.js";

export default interface Interface {

	readonly RequestIdentifier: number;

	readonly Result: Uint8Array;

	readonly Error?: RPCError;
}
