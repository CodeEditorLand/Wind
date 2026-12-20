/**
 * # Wind/Test/Types.test.ts: Wind error types and event-interceptor default gate.
 *
 * @module Test/Types
 *
 * ## Contract
 *
 * - `ConfigurationNotReadyError` is an `Error` with `_tag =
 *   "ConfigurationNotReadyError"` and message `Configuration not yet resolved
 *   from preload`.
 * - `SandboxNotReadyError` is an `Error` with `_tag = "SandboxNotReadyError"`
 *   and message `window.vscode is not initialized. Preload script not
 *   executed.`.
 * - `IPCChannelError(channel, cause)` is an `Error` with `_tag =
 *   "IPCChannelError"`, the `channel` name, the `cause`, and message
 *   `IPC channel '<channel>' error: <cause>`.
 * - `installEventInterceptor` is a no-op at the default `TierShim = None`:
 *   `EventTarget.prototype.addEventListener` keeps its original reference.
 * - `MUST` fail on any violation; no silent skip.
 *
 * ## Limits
 *
 * - The `Own`/`Preempt` event interception path is not exercised because the
 *   vitest `__LandTier_Shim__` define is fixed to `"None"`.
 */

import { describe, expect, it } from "vitest";

import installEventInterceptor from "../Source/Shim/EventInterceptor.js";

import { ConfigurationNotReadyError } from "../Source/Types/Error/ConfigurationNotReadyError.js";

import { IPCChannelError } from "../Source/Types/Error/IPCChannelError.js";

import { SandboxNotReadyError } from "../Source/Types/Error/SandboxNotReadyError.js";

describe("Wind types and defaults", () => {
	it("ConfigurationNotReadyError carries its tag and message", () => {
		const Failure = new ConfigurationNotReadyError();

		expect(Failure).toBeInstanceOf(globalThis.Error);

		expect(Failure).toBeInstanceOf(ConfigurationNotReadyError);

		expect(Failure._tag).toBe("ConfigurationNotReadyError");

		expect(Failure.message).toBe(
			"Configuration not yet resolved from preload",
		);
	});

	it("SandboxNotReadyError carries its tag and message", () => {
		const Failure = new SandboxNotReadyError();

		expect(Failure).toBeInstanceOf(globalThis.Error);

		expect(Failure._tag).toBe("SandboxNotReadyError");

		expect(Failure.message).toBe(
			"window.vscode is not initialized. Preload script not executed.",
		);
	});

	it("IPCChannelError carries channel, cause and message", () => {
		const Cause = new globalThis.Error("socket closed");

		const Failure = new IPCChannelError("commands", Cause);

		expect(Failure).toBeInstanceOf(globalThis.Error);

		expect(Failure._tag).toBe("IPCChannelError");

		expect(Failure.channel).toBe("commands");

		expect(Failure.cause).toBe(Cause);

		expect(Failure.message).toBe(
			"IPC channel 'commands' error: Error: socket closed",
		);
	});

	it("installEventInterceptor is a no-op at TierShim None", () => {
		const Original = EventTarget.prototype.addEventListener;

		installEventInterceptor();

		expect(EventTarget.prototype.addEventListener).toBe(Original);
	});
});
