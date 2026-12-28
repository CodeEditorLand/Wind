/**
 * # Wind/Test/Bridge.test.ts: Wind bridge surface gates.
 *
 * @module Test/Bridge
 *
 * ## Contract
 *
 * - `ResolveRoute maps channel ids to wire prefixes and refuses unknown ones`:
 *   alias names (`localFilesystem` -> `file`), generated prefix names
 *   (`commands` -> `commands`), predicate prefixes (`localPty` -> `localPty`)
 *   resolve; an undeclared channel returns `null`.
 * - `ChannelEventBridge maps channel events to sky:// wires`: configuration,
 *   extension install/uninstall, lifecycle, storage and terminal-property rows
 *   resolve to the `SkyEvent` wire names; an unknown channel or event returns
 *   `undefined`.
 * - `ChannelEventBridge reshapes Mountain payloads`: `localFilesystem.fileChange`
 *   maps `{ kind, path }` to `IFileChange[]` (and passes a `changes` array
 *   through), `storage.onDidChangeStorage` maps `{ key, deleted: true }` to
 *   `{ changed: [], deleted: [key] }`, and `localPty.onDidChangeProperty` maps
 *   `{ id, property, value }` to `{ id, property: { type, value } }`;
 *   extension install/uninstall events carry the default profile's
 *   `extensions.json` `profileLocation` when Mountain echoes none — derived by
 *   the generated `DefaultProfileExtensionsURIOf` from the active
 *   `preloadGlobals.configuration` descriptor paths (else the generated
 *   degraded descriptor root, never a `/User/...` placeholder) — and
 *   `onDidInstallExtensions` preserves Mountain's `local` envelope.
 * - `SkyEvent mirror carries the tree-view drop-file request wire`:
 *   `SkyEvent.TreeViewResolveDropFileData` is
 *   `sky://tree-view/resolveDropFileData`.
 * - `StubChannels is empty after the burn-down and HydrateStub still hydrates a
 *   row`: no stub rows remain (`StubChannels` has no keys, `policy`/`sign`
 *   undefined) while `HydrateStub` still turns a synthetic row into values,
 *   `undefined` sentinels and settled promises.
 * - `NextCorrelationID mints monotonic salted ids`: `wind-<salt>-<n>` shape and
 *   strictly increasing counters.
 * - `RequestWithCorrelation sends correlationID beside method and params`:
 *   invoke receives `MountainIPCInvoke` with `{ correlationID, method, params }`.
 * - `RequestWithCorrelation rejects pre-cancelled callers without invoking`.
 * - `RequestWithCorrelation cancels an in-flight call and rejects CancelledError`:
 *   aborting sends a `MountainIPCReceiveMessage` envelope with `channel: "wind"`,
 *   `Kind: "Cancel"`, `Type: "cancel"` and the same correlation id, and the
 *   promise rejects with `CancelledError`; `TimeoutMs` takes the same path with
 *   reason `timeout`.
 * - `SwallowMap defaults to passthrough and loads the generated rules`: empty
 *   ruleset returns `{ action: "PASSTHROUGH", redirectTo: "None" }`;
 *   `loadDefaults()` swallows `statusbar:` to `Wind` and `product:` to
 *   `Mountain`; unknown methods pass through.
 * - `MUST` fail on any violation; no silent skip.
 *
 * ## Limits
 *
 * - Correlation tests use a mock invoke; the real Tauri wire is not exercised.
 * - `Source/Preload.ts` is a script with no exports; it is not imported here.
 */

import { describe, expect, it } from "vitest";

import ChannelEventBridge from "../Source/IPC/ChannelEvent.js";

import ResolveRoute from "../Source/IPC/ChannelRoute.js";

import StubChannels from "../Source/IPC/ChannelStub.js";

import { HydrateStub } from "../Source/IPC/ChannelStubMap.js";

import SkyEvent from "../Source/IPC/SkyEvent.js";

import {
	CancelledError,
	EmitCancel,
	NextCorrelationID,
	RequestWithCorrelation,
} from "../Source/Service/Correlation.js";

import SwallowMap from "../Source/Shim/SwallowMap.js";

describe("Wind bridge surfaces", () => {
	it("ResolveRoute maps channel ids to wire prefixes and refuses unknown ones", () => {
		expect(ResolveRoute("localFilesystem")).toBe("file");

		expect(ResolveRoute("commands")).toBe("commands");

		expect(ResolveRoute("localPty")).toBe("localPty");

		expect(ResolveRoute("no-such-channel")).toBeNull();
	});

	it("ChannelEventBridge maps channel events to sky:// wires", () => {
		expect(
			ChannelEventBridge["configuration"]?.["onDidChangeConfiguration"]
				?.Channel,
		).toBe(SkyEvent.ConfigurationChanged);

		expect(
			ChannelEventBridge["extensions"]?.["onDidInstallExtension"]
				?.Channel,
		).toBe(SkyEvent.ExtensionsInstalled);

		expect(
			ChannelEventBridge["extensions"]?.["onDidUninstallExtension"]
				?.Channel,
		).toBe(SkyEvent.ExtensionsUninstalled);

		expect(
			ChannelEventBridge["storage"]?.["onDidChangeStorage"]?.Channel,
		).toBe(SkyEvent.StorageChanged);

		expect(
			ChannelEventBridge["localPty"]?.["onDidChangeProperty"]?.Channel,
		).toBe(SkyEvent.TerminalPropertyChanged);

		expect(
			ChannelEventBridge["extensions"]?.["onDidInstallExtensions"]
				?.Channel,
		).toBe(SkyEvent.ExtensionsInstalled);

		expect(ChannelEventBridge["no-such-channel"]).toBeUndefined();

		expect(
			ChannelEventBridge["configuration"]?.["no-such-event"],
		).toBeUndefined();
	});

	it("ChannelEventBridge reshapes Mountain payloads", () => {
		expect(
			ChannelEventBridge["localFilesystem"]?.["fileChange"]?.Map?.({
				kind: "change",

				path: "/a/b.txt",
			}),
		).toEqual([
			{
				resource: { path: "/a/b.txt", scheme: "file" },

				type: 0,
			},
		]);

		expect(
			ChannelEventBridge["localFilesystem"]?.["fileChange"]?.Map?.({
				changes: [{ type: 2 }],

				handle: "7",
			}),
		).toEqual([{ type: 2 }]);

		expect(
			ChannelEventBridge["storage"]?.["onDidChangeStorage"]?.Map?.({
				deleted: true,

				key: "theme",

				scope: "global",
			}),
		).toEqual({ changed: [], deleted: ["theme"] });

		expect(
			ChannelEventBridge["storage"]?.["onDidChangeStorage"]?.Map?.({
				changed: [["theme", "dark"]],

				deleted: [],
			}),
		).toEqual({ changed: [["theme", "dark"]], deleted: [] });

		expect(
			ChannelEventBridge["localPty"]?.["onDidChangeProperty"]?.Map?.({
				id: 3,

				property: 0,

				value: "/tmp",
			}),
		).toEqual({
			id: 3,

			property: { type: "cwd", value: "/tmp" },
		});
	});

	it("ChannelEventBridge keeps local and profileLocation on extension events", () => {
		delete (globalThis as any).preloadGlobals;

		const DefaultProfile = {
			$mid: 1,

			authority: "",

			fragment: "",

			path: "/tmp.fiddee/extensions/extensions.json",

			query: "",

			scheme: "vscode-userdata",
		};

		const Local = {
			identifier: { id: "publisher.extension" },

			location: { path: "/ext", scheme: "file" },

			version: "1.2.3",
		};

		expect(
			ChannelEventBridge["extensions"]?.["onDidInstallExtensions"]?.Map?.(
				{
					identifier: { id: "publisher.extension" },

					local: Local,

					location: "user",

					version: "1.2.3",
				},
			),
		).toEqual([
			{
				identifier: { id: "publisher.extension" },

				local: Local,

				operation: 2,

				profileLocation: DefaultProfile,

				version: "1.2.3",
			},
		]);

		const Echoed = {
			authority: "",

			fragment: "",

			path: "/User/profiles/work/extensions.json",

			query: "",

			scheme: "vscode-userdata",
		};

		expect(
			ChannelEventBridge["extensions"]?.["onInstallExtension"]?.Map?.({
				identifier: "publisher.extension",

				location: "user",

				profileLocation: Echoed,

				version: "1.2.3",
			}),
		).toEqual({
			identifier: { id: "publisher.extension" },

			profileLocation: Echoed,

			source: "user",

			version: "1.2.3",
		});

		expect(
			ChannelEventBridge["extensions"]?.["onDidInstallExtension"]?.Map?.({
				identifier: { id: "publisher.extension" },
			}),
		).toMatchObject({
			identifier: { id: "publisher.extension" },

			profileLocation: DefaultProfile,
		});

		expect(
			ChannelEventBridge["extensions"]?.[
				"onDidUninstallExtension"
			]?.Map?.({ identifier: { id: "publisher.extension" } }),
		).toEqual({
			identifier: { id: "publisher.extension" },

			profileLocation: DefaultProfile,
		});

		expect(
			ChannelEventBridge["extensions"]?.["onUninstallExtension"]?.Map?.({
				identifier: { id: "publisher.extension" },
			}),
		).toEqual({
			identifier: { id: "publisher.extension" },

			profileLocation: DefaultProfile,
		});

		expect(
			ChannelEventBridge["extensions"]?.["onDidInstallExtensions"]?.Map?.(
				{ version: "1.2.3" },
			),
		).toBeUndefined();
	});

	it("ChannelEventBridge derives the default profileLocation from the active descriptor paths", () => {
		(globalThis as any).preloadGlobals = {
			configuration: {
				extensionsPath: "D:\\Lodge\\extensions-dir",

				userDataDir: "D:\\data",
			},
		};

		try {
			expect(
				ChannelEventBridge["extensions"]?.[
					"onDidUninstallExtension"
				]?.Map?.({ identifier: { id: "publisher.extension" } }),
			).toEqual({
				identifier: { id: "publisher.extension" },

				profileLocation: {
					$mid: 1,

					authority: "",

					fragment: "",

					path: "/D:/Lodge/extensions-dir/extensions.json",

					query: "",

					scheme: "vscode-userdata",
				},
			});
		} finally {
			delete (globalThis as any).preloadGlobals;
		}
	});

	it("StubChannels is empty after the burn-down and HydrateStub still hydrates a row", async () => {
		expect(Object.keys(StubChannels)).toEqual([]);

		expect(StubChannels["policy"]).toBeUndefined();

		expect(StubChannels["sign"]).toBeUndefined();

		expect(StubChannels["no-such-channel"]).toBeUndefined();

		const Rows = HydrateStub([
			{
				Channel: "synthetic",

				Methods: {
					empty: { __Stub: "Undefined" },

					ping: "pong",

					settled: { Value: 7, __Stub: "Resolved" },
				},
			},
		]);

		expect(Rows["synthetic"]?.["ping"]).toBe("pong");

		expect(Rows["synthetic"]?.["empty"]).toBeUndefined();

		expect(await (Rows["synthetic"]?.["settled"] as Promise<unknown>)).toBe(
			7,
		);
	});

	it("NextCorrelationID mints monotonic salted ids", () => {
		const First = NextCorrelationID();

		const Second = NextCorrelationID();

		expect(First).toMatch(/^wind-[0-9a-f]+-\d+$/);

		expect(Second).toMatch(/^wind-[0-9a-f]+-\d+$/);

		const FirstCounter = Number(First.slice(First.lastIndexOf("-") + 1));

		expect(
			Number(Second.slice(Second.lastIndexOf("-") + 1)),
		).toBeGreaterThan(FirstCounter);
	});

	it("RequestWithCorrelation sends correlationID beside method and params", async () => {
		const Calls: {
			Command: string;

			Args: Record<string, unknown> | undefined;
		}[] = [];

		expect(
			await RequestWithCorrelation<string>(
				async (
					Command: string,

					Args?: Record<string, unknown>,
				): Promise<unknown> => {
					Calls.push({ Args, Command });

					return "ok";
				},

				"commands:execute",

				["a", 1],
			),
		).toBe("ok");

		expect(Calls.length).toBe(1);

		expect(Calls[0]?.Command).toBe("MountainIPCInvoke");

		const Args = Calls[0]?.Args ?? {};

		expect(Args["method"]).toBe("commands:execute");

		expect(Args["params"]).toEqual(["a", 1]);

		expect(typeof Args["correlationID"]).toBe("string");

		expect(Args).not.toHaveProperty("correlationID.params");
	});

	it("RequestWithCorrelation rejects pre-cancelled callers without invoking", async () => {
		let Invoked = 0;

		const Invoke = async (): Promise<unknown> => {
			Invoked += 1;

			return "never";
		};

		const Controller = new AbortController();

		Controller.abort();

		await expect(
			RequestWithCorrelation(Invoke, "commands:execute", [], {
				Signal: Controller.signal,
			}),
		).rejects.toBeInstanceOf(CancelledError);

		expect(Invoked).toBe(0);
	});

	it("RequestWithCorrelation cancels an in-flight call and rejects CancelledError", async () => {
		const Calls: {
			Command: string;

			Args: Record<string, unknown> | undefined;
		}[] = [];

		const Invoke = (
			Command: string,

			Args?: Record<string, unknown>,
		): Promise<unknown> => {
			Calls.push({ Args, Command });

			if (Command === "MountainIPCReceiveMessage") {
				return Promise.resolve(undefined);
			}

			return new Promise<unknown>(() => {});
		};

		const Controller = new AbortController();

		const Pending = RequestWithCorrelation(Invoke, "commands:execute", [], {
			Signal: Controller.signal,
		});

		Controller.abort();

		const Error = await Pending.catch((Caught: unknown) => Caught);

		expect(Error).toBeInstanceOf(CancelledError);

		const Cancelled = Error as CancelledError;

		expect(Cancelled.Reason).toBe("aborted");

		const CancelCall = Calls.find(
			(Call) => Call.Command === "MountainIPCReceiveMessage",
		);

		expect(CancelCall, "cancel envelope sent").toBeDefined();

		const Message = CancelCall?.Args?.["message"] as any;

		expect(Message?.channel).toBe("wind");

		expect(Message?.data?.Kind).toBe("Cancel");

		expect(Message?.data?.Type).toBe("cancel");

		expect(Message?.data?.CorrelationID).toBe(Cancelled.CorrelationID);
	});

	it("RequestWithCorrelation times out with reason timeout", async () => {
		const Calls: string[] = [];

		const Error = await RequestWithCorrelation(
			(Command: string): Promise<unknown> => {
				Calls.push(Command);

				if (Command === "MountainIPCReceiveMessage") {
					return Promise.resolve(undefined);
				}

				return new Promise<unknown>(() => {});
			},

			"commands:execute",

			[],

			{ TimeoutMs: 10 },
		).catch((Caught: unknown) => Caught);

		expect(Error).toBeInstanceOf(CancelledError);

		expect((Error as CancelledError).Reason).toBe("timeout");

		expect(Calls).toContain("MountainIPCReceiveMessage");
	});

	it("EmitCancel never throws when invoke rejects", () => {
		expect(() =>
			EmitCancel(
				() => Promise.reject(new Error("no host")),

				"wind-salt-1",

				"aborted",
			),
		).not.toThrow();
	});

	it("SwallowMap defaults to passthrough and loads the generated rules", () => {
		SwallowMap.load([]);

		expect(SwallowMap.decide("anything")).toEqual({
			action: "PASSTHROUGH",
			redirectTo: "None",
		});

		SwallowMap.loadDefaults();

		expect(SwallowMap.decide("statusbar:set")).toEqual({
			action: "SWALLOW",
			redirectTo: "Wind",
		});

		expect(SwallowMap.decide("MountainIPCInvoke")).toEqual({
			action: "SWALLOW",
			redirectTo: "Mountain",
		});

		expect(SwallowMap.decide("telemetry:*")).toEqual({
			action: "DISCARD",
			redirectTo: "None",
		});

		expect(SwallowMap.decide("telemetry:event")).toEqual({
			action: "DISCARD",
			redirectTo: "None",
		});

		expect(SwallowMap.decide("product:get")).toEqual({
			action: "SWALLOW",
			redirectTo: "Mountain",
		});

		expect(SwallowMap.decide("no-such-method")).toEqual({
			action: "PASSTHROUGH",
			redirectTo: "None",
		});

		SwallowMap.load([]);
	});

	it("SkyEvent mirror carries the tree-view drop-file request wire", () => {
		expect(SkyEvent.TreeViewResolveDropFileData).toBe(
			"sky://tree-view/resolveDropFileData",
		);
	});
});
