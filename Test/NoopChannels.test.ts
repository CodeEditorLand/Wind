/**
 * # Wind/Test/NoopChannels.test.ts: Wind-side contract for Mountain's `Value::Null` no-op channels.
 *
 * @module Test/NoopChannels
 *
 * ## Contract
 *
 * - `generated Channel registry declares the no-op prefixes`: the registry
 *   carries `meteredConnection:SetIsBrowserConnectionMetered` plus the
 *   `browserView` and `keyboardLayout` channel ids that supply their prefixes.
 * - `ResolveRoute resolves the no-op prefixes`: `meteredConnection`,
 *   `browserView` and `keyboardLayout` resolve to themselves (and the
 *   `browserViewGroup` alias resolves to `browserView`).
 * - `stub table does not shadow the Mountain no-op commands`: `StubChannels`
 *   has no local answer for `meteredConnection:SetIsBrowserConnectionMetered`,
 *   `browserView:updateWindowConfiguration` or
 *   `keyboardLayout:setWaylandKeymapDefault`, so each reaches Mountain's honest
 *   `Ok(Value::Null)` handler instead of a fake local value.
 * - `no-op calls forward to Mountain and preserve the null result`: each
 *   command invokes `MountainIPCInvoke` with its wire method name and the
 *   `null` answer is returned as `null` (not treated as a miss).
 * - `MUST` fail on any violation; no silent skip.
 *
 * ## Limits
 *
 * - Stubs `window.__TAURI__.core.invoke`; Mountain's Rust handlers are not
 *   executed here. The `Ok(Value::Null)` side is asserted by the Rust contract
 *   tests; this file pins the Wind routing and pass-through.
 * - `TierShim` is `None` (vitest `__LandTier_Shim__` define).
 */

import { beforeEach, describe, expect, it, vi } from "vitest";

import Channel from "../Source/IPC/Channel.js";
import { ResolveRoute } from "../Source/IPC/ChannelRoute.js";
import { StubChannels } from "../Source/IPC/ChannelStub.js";
import { TauriMainProcessService } from "../Source/Service/TauriMainProcessService.js";

const Calls: {
	Command: string;

	Args: Record<string, unknown> | undefined;
}[] = [];

const Invoke = vi.fn(
	async (
		Command: string,

		Args?: Record<string, unknown>,
	): Promise<unknown> => {
		Calls.push({ Args, Command });

		if (Command === "MountainIPCInvoke") return null;

		return undefined;
	},
);

beforeEach(() => {
	Calls.length = 0;

	Invoke.mockClear();

	(globalThis as any).window = {
		__TAURI__: { core: { invoke: Invoke } },
	};
});

describe("NoopChannels", () => {
	it("generated Channel registry declares the no-op prefixes", () => {
		const WireValues = Object.values(Channel);

		expect(Channel.MeteredConnectionSetIsBrowserConnectionMetered).toBe(
			"meteredConnection:SetIsBrowserConnectionMetered",
		);

		expect(WireValues).toContain("browserView:updateConfiguration");

		expect(WireValues).toContain("keyboardLayout:getKeyboardLayoutData");
	});

	it("ResolveRoute resolves the no-op prefixes", () => {
		expect(ResolveRoute("meteredConnection")).toBe("meteredConnection");

		expect(ResolveRoute("browserView")).toBe("browserView");

		expect(ResolveRoute("browserViewGroup")).toBe("browserView");

		expect(ResolveRoute("keyboardLayout")).toBe("keyboardLayout");
	});

	it("stub table does not shadow the Mountain no-op commands", () => {
		const Shadowed = (
			ChannelName: string,

			Command: string,
		): boolean =>
			StubChannels[ChannelName] !== undefined &&
			Object.prototype.hasOwnProperty.call(
				StubChannels[ChannelName],

				Command,
			);

		expect(
			Shadowed(
				"meteredConnection",

				"SetIsBrowserConnectionMetered",
			),
		).toBe(false);

		expect(Shadowed("browserView", "updateWindowConfiguration")).toBe(
			false,
		);

		expect(Shadowed("keyboardLayout", "setWaylandKeymapDefault")).toBe(
			false,
		);
	});

	it("no-op calls forward to Mountain and preserve the null result", async () => {
		const Service = new TauriMainProcessService(1);

		expect(
			await Service.getChannel("meteredConnection").call(
				"SetIsBrowserConnectionMetered",

				[false],
			),
		).toBeNull();

		expect(
			await Service.getChannel("browserView").call(
				"updateWindowConfiguration",

				[{ enabled: true }],
			),
		).toBeNull();

		expect(
			await Service.getChannel("keyboardLayout").call(
				"setWaylandKeymapDefault",

				[],
			),
		).toBeNull();

		const Methods = Calls.filter(
			(Call) => Call.Command === "MountainIPCInvoke",
		).map((Call) => Call.Args?.["method"]);

		expect(Methods).toEqual([
			"meteredConnection:SetIsBrowserConnectionMetered",

			"browserView:updateWindowConfiguration",

			"keyboardLayout:setWaylandKeymapDefault",
		]);

		const MeteredCall = Calls.find(
			(Call) =>
				Call.Command === "MountainIPCInvoke" &&
				Call.Args?.["method"] ===
					"meteredConnection:SetIsBrowserConnectionMetered",
		);

		expect(MeteredCall?.Args?.["params"]).toEqual([false]);
	});
});
