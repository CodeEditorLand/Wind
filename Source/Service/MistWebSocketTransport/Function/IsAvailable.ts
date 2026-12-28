/** True when the transport is not dead and its socket is open. */

import State from "../State.js";

export default (): boolean => {

	return (
		!State.dead &&
		State.ws !== null &&
		State.ws.readyState === WebSocket.OPEN
	);
};
