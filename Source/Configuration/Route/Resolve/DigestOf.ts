/**
 * FNV-1a 32-bit hex digest of the UTF-8 bytes of `Text`, deterministic across
 * runtimes through the shared Common `Digest` owner.
 */

import { DigestFNV1a32 } from "@codeeditorland/common/Target/Function/Digest.js";

export default (Text: string): string =>
	DigestFNV1a32(new TextEncoder().encode(Text));
