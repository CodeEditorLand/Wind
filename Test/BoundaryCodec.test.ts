/**
 * # Wind/Test/BoundaryCodec.test.ts: gRPC/Connect JSON decoders use the shared boundary runtime.
 *
 * @module Test/BoundaryCodec
 *
 * ## Contract
 *
 * - `DecodeJSON` keeps the empty and `"null"` -> `undefined` policy, decodes
 *   valid JSON text, and rejects malformed text, forbidden keys and
 *   over-depth payloads with a typed `BoundaryError`.
 * - `DecodeJSONValue` keeps `null` and the empty -> `undefined` policy and
 *   rejects malformed text with a typed `BoundaryError`.
 * - `DecodeConnectEndStream` keeps the typed defaults for an absent error
 *   (`{}`), a non-string code (`"unknown"`), non-array details (`[]`) and a
 *   non-string message (`""`), keeps unknown fields, and rejects malformed or
 *   non-object error payloads with a typed `BoundaryError`.
 * - `EncodeJSON` keeps the `undefined` -> `null` default and rejects non-JSON
 *   values with a typed `BoundaryError`.
 * - `MUST` fail on any violation; no silent skip.
 *
 * ## Limits
 *
 * - Exercises the decoders only; no live gRPC/Connect transport.
 */

import { describe, expect, it } from "vitest";

import { BoundaryError } from "@codeeditorland/common/Target/Function/Boundary.js";

import DecodeConnectEndStream from "../Source/Transport/Codec/Connect/DecodeConnectEndStream.js";

import DecodeJSON from "../Source/Service/gRPCChannelClient/Support/DecodeJSON.js";

import DecodeJSONValue from "../Source/Service/gRPCChannelClient/Support/DecodeJSONValue.js";

import EncodeJSON from "../Source/Service/gRPCChannelClient/Support/EncodeJSON.js";

const EncodeText = (Text: string): Uint8Array => new TextEncoder().encode(Text);

const DecodeText = (Bytes: Uint8Array): string =>
	new TextDecoder().decode(Bytes);

const DeepJSON = (Depth: number): string =>
	"[".repeat(Depth) + "]".repeat(Depth);

describe("Boundary codec migration", () => {
	it("DecodeJSON keeps empty/null defaults and decodes valid JSON", () => {
		expect(DecodeJSON(new Uint8Array())).toBeUndefined();

		expect(DecodeJSON(EncodeText("  null  "))).toBeUndefined();

		expect(
			DecodeJSON(EncodeText('{"a":[1,true,null],"b":"text"}')),
		).toEqual({ a: [1, true, null], b: "text" });
	});

	it("DecodeJSON rejects malformed, forbidden and over-depth payloads", () => {
		expect(() => DecodeJSON(EncodeText("{not-json"))).toThrow(
			BoundaryError,
		);

		try {
			DecodeJSON(EncodeText("{not-json"));
		} catch (Failure: unknown) {
			expect(Failure).toBeInstanceOf(BoundaryError);

			expect((Failure as BoundaryError).Code).toBe("MalformedJSON");
		}

		try {
			DecodeJSON(EncodeText('{"__proto__":{"polluted":true}}'));
		} catch (Failure: unknown) {
			expect(Failure).toBeInstanceOf(BoundaryError);

			expect((Failure as BoundaryError).Code).toBe("ForbiddenKey");
		}

		try {
			DecodeJSON(EncodeText(DeepJSON(80)));
		} catch (Failure: unknown) {
			expect(Failure).toBeInstanceOf(BoundaryError);

			expect((Failure as BoundaryError).Code).toBe("DepthExceeded");
		}
	});

	it("DecodeJSONValue preserves null and rejects malformed text", () => {
		expect(DecodeJSONValue(new Uint8Array())).toBeUndefined();

		expect(DecodeJSONValue(EncodeText("null"))).toBeNull();

		expect(DecodeJSONValue(EncodeText("[1,2]"))).toEqual([1, 2]);

		expect(() => DecodeJSONValue(EncodeText("{"))).toThrow(BoundaryError);
	});

	it("DecodeConnectEndStream preserves typed defaults and keeps unknown fields", () => {
		expect(DecodeConnectEndStream(new Uint8Array())).toEqual({});

		expect(DecodeConnectEndStream(EncodeText('{"unknown":1}'))).toEqual({});

		expect(
			DecodeConnectEndStream(
				EncodeText(
					'{"error":{"code":"not_found","message":"missing","details":[1],"extra":true}}',
				),
			),
		).toEqual({
			Error: { Code: "not_found", Details: [1], Message: "missing" },
		});

		expect(
			DecodeConnectEndStream(
				EncodeText('{"error":{"code":5,"message":null,"details":"x"}}'),
			),
		).toEqual({ Error: { Code: "unknown", Details: [], Message: "" } });

		expect(DecodeConnectEndStream(EncodeText('{"error":{}}'))).toEqual({
			Error: { Code: "unknown", Details: [], Message: "" },
		});
	});

	it("DecodeConnectEndStream rejects malformed and non-object errors", () => {
		expect(() => DecodeConnectEndStream(EncodeText("{not-json"))).toThrow(
			BoundaryError,
		);

		expect(() =>
			DecodeConnectEndStream(EncodeText('{"error":null}')),
		).toThrow(BoundaryError);
	});

	it("EncodeJSON keeps the undefined default and rejects non-JSON values", () => {
		expect(DecodeText(EncodeJSON(undefined))).toBe("null");

		expect(DecodeText(EncodeJSON({ a: [1, true, null] }))).toBe(
			'{"a":[1,true,null]}',
		);

		expect(() => EncodeJSON({ a: undefined })).toThrow(BoundaryError);

		expect(() => EncodeJSON(Number.NaN)).toThrow(BoundaryError);
	});
});
