/** Decoded Connect end-stream frame. */

import type ConnectStreamError from "./ConnectStreamError.js";

export default interface Interface {

	readonly Error?: ConnectStreamError;
}
