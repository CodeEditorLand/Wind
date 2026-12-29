/**
 * # Wind/Source/Service/TauriChannelClient/Function/EncodeFrameBatch.ts:
 * encode ordered channel frames into the compact batch wire.
 *
 * ## Contract
 *
 * - `default(Frames) -> string`: concatenates `[length: u32 big-endian][frame
 *   bytes]` for every frame in order and base64-encodes the result as standard
 *   padded RFC 4648 text.
 * - `MUST` preserve frame order and boundaries byte-for-byte.
 *
 * ## Limits
 *
 * - The caller enforces the Transport Policy item/byte bounds before encoding;
 *   this function only encodes the frames it is given.
 */

import { LENGTH_PREFIX_HEADER_BYTES } from "@codeeditorland/common/Generated/TransportPolicy/Constants.js";

import EncodeBytesBase64 from "@codeeditorland/common/Target/Function/EncodeBytesBase64.js";

export default (Frames: readonly Uint8Array[]): string => {
	let Total = 0;

	for (const Frame of Frames) {
		Total += LENGTH_PREFIX_HEADER_BYTES + Frame.byteLength;
	}

	const Out = new Uint8Array(Total);

	let Offset = 0;

	for (const Frame of Frames) {
		const Length = Frame.byteLength;

		Out[Offset] = (Length >>> 24) & 0xff;

		Out[Offset + 1] = (Length >>> 16) & 0xff;

		Out[Offset + 2] = (Length >>> 8) & 0xff;

		Out[Offset + 3] = Length & 0xff;

		Out.set(Frame, Offset + LENGTH_PREFIX_HEADER_BYTES);

		Offset += LENGTH_PREFIX_HEADER_BYTES + Length;
	}

	return EncodeBytesBase64(Out);
};
