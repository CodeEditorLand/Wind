/**
 * # Wind/Source/IPC/CoverageUnavailable: typed form of Mountain's structured coverage-gap error.
 *
 * @module Wind/IPC/CoverageUnavailable
 *
 * ## Contract
 *
 * - `ParseCoverageUnavailable(Message)` parses Mountain's
 *   `ReactorCoverage::Dispatch::Unavailable` error text
 *   (`IPC coverage unavailable: method='...' route=... requested=...
 *   fell_back=... reason='...' confidence=... channel=... claim=...
 *   generated_gap=... priority=... flags=0x... gap_total=...`) into a
 *   `CoverageUnavailableReport`; it returns `null` for any other text.
 * - `CoverageUnavailableError` carries the parsed fields plus the original
 *   message (`name = "CoverageUnavailableError"`, `_tag =
 *   "CoverageUnavailableError"`).
 * - `CoverageUnavailableOf(Cause)` returns the error unchanged when it is
 *   already a `CoverageUnavailableError`, wraps a matching string/`Error`
 *   message (including a `RendererRPCError` prefix) in one, and returns `null`
 *   otherwise.
 *
 * ## Limits
 *
 * - Mountain's `Unavailable` error is a structured string on the existing
 *   `Result<Value, String>` protocol; this module only parses that text and
 *   never changes the routing decision or the error message.
 * - The parser expects the exact field order emitted by
 *   `ReactorCoverage/Dispatch/Unavailable.rs`; a future format change returns
 *   `null` instead of guessing.
 */

export type { default as CoverageUnavailableReport } from "./CoverageUnavailable/CoverageUnavailableReport.js";

export { default as ParseCoverageUnavailable } from "./CoverageUnavailable/ParseCoverageUnavailable.js";

export { default as CoverageUnavailableError } from "./CoverageUnavailable/CoverageUnavailableError.js";

export { default as CoverageUnavailableOf } from "./CoverageUnavailable/CoverageUnavailableOf.js";
