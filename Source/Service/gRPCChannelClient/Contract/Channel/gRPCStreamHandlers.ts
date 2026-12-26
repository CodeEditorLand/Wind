/** Callbacks for an `OpenStream` session. */

import type { GenericResponse } from "../../../../Transport/Codec.js";

export default interface Interface {

	readonly OnNotification?: (
		Method: string,

		Payload: unknown,

		ChannelId: number,
	) => void;

	readonly OnResponse?: (Response: GenericResponse) => void;

	readonly OnError?: (Error: unknown) => void;
}
