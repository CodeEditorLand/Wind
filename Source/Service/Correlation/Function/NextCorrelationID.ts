/**
 * Mint the next correlation id: monotonic within the document, salted per
 * document. A counter - not a UUID - because Mountain's own registry is a set
 * keyed by this string and a monotonic id makes a log line readable.
 */

import State from "../State.js";

import ID_PREFIX from "../Value/ID_PREFIX.js";

export default (): string => {

	State.Counter += 1;

	return `${ID_PREFIX}-${State.Salt}-${State.Counter}`;
};
