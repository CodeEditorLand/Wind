/** Mint one per-connection channel id. */

import State from "../State.js";

export default (): string => {

	State.Counter += 1;

	return `wind-grpc-${State.Salt}-${State.Counter}`;
};
