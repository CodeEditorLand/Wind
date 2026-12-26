/** Extract the first frame (flag + body) from a gRPC frame stream. */

import type FramedMessage from "./FramedMessage.js";

export default (Bytes: Uint8Array): FramedMessage | undefined => {

	if (Bytes.length < 5) return undefined;

	const Flag = Bytes[0]!;

	const Length = new DataView(
		Bytes.buffer,

		Bytes.byteOffset,

		Bytes.byteLength,
	).getUint32(1, false);

	if (Bytes.length < 5 + Length) return undefined;

	return { Body: Bytes.subarray(5, 5 + Length), Flag };
};
