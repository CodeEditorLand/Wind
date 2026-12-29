/**
 * # Wind/Source/Service/TauriChannelClient/Function/DecodeFrameBatch.ts:
 * decode the compact batch wire into ordered channel frames.
 *
 * ## Contract
 *
 * - `default(Text) -> Uint8Array[] | null`: base64-decodes `Text` and splits
 *   `[length: u32 big-endian][frame bytes]` records in order; returns `null`
 *   for non-string input, invalid base64, a truncated length header, a length
 *   past the buffer, a zero-length frame or more than
 *   `TAURI_COALESCE_MAX_ITEMS` frames.
 * - An empty batch decodes to an empty array (a batch of only no-reply frames).
 * - `MUST` preserve frame order and boundaries byte-for-byte.
 *
 * ## Limits
 *
 * - No byte bound is applied here: a single handler reply frame may exceed one
 *   request batch's Transport Policy byte budget.
 */

import {
	LENGTH_PREFIX_HEADER_BYTES,
	TAURI_COALESCE_MAX_ITEMS,
} from "@codeeditorland/common/Generated/TransportPolicy/Constants.js";

import DecodeBase64 from "@codeeditorland/common/Target/Function/DecodeBase64.js";

export default (Text: unknown): Uint8Array[] | null => {
	if (typeof Text !== "string") return null;

	const Bytes = DecodeBase64(Text);

	if (Bytes === undefined) return null;

	const Frames: Uint8Array[] = [];

	let Offset = 0;

	while (Offset < Bytes.byteLength) {
		if (Bytes.byteLength - Offset < LENGTH_PREFIX_HEADER_BYTES) return null;

		const Length =
			((Bytes[Offset]! << 24) |
				(Bytes[Offset + 1]! << 16) |
				(Bytes[Offset + 2]! << 8) |
				Bytes[Offset + 3]!) >>>
			0;

		Offset += LENGTH_PREFIX_HEADER_BYTES;

		if (Length === 0) return null;

		if (Bytes.byteLength - Offset < Length) return null;

		if (Frames.length >= TAURI_COALESCE_MAX_ITEMS) return null;

		Frames.push(Bytes.subarray(Offset, Offset + Length));

		Offset += Length;
	}

	return Frames;
};
