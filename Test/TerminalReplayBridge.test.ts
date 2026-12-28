/**
 * # Wind/Test/TerminalReplayBridge.test.ts: localPty replay event reshaping.
 *
 * ## Contract
 *
 * - `localPty.onProcessReplay` is bridged to `sky://terminal/replay`.
 * - Mountain's `{ id, event }` payload passes through as
 *   `{ id, event: IPtyHostProcessReplayEvent }` for `BasePty.handleReplay`.
 * - Malformed payloads (missing id/event/events) are dropped, never emitted as
 *   an undefined replay event.
 */

import { describe, expect, it } from "vitest";

import ChannelEvent from "../Source/IPC/ChannelEvent.js";

import SkyEvent from "../Source/IPC/SkyEvent.js";

const LocalPty = (
	ChannelEvent as unknown as Record<
		string,

		Record<
			string,

			{
				Channel: string;

				Map?: (Payload: unknown) => unknown;
			}
		>
	>
)["localPty"]!;

describe("localPty onProcessReplay bridge", () => {
	it("maps the replay event to VS Code's IPtyService shape", () => {
		const Row = LocalPty["onProcessReplay"]!;

		expect(SkyEvent.TerminalReplay).toBe("sky://terminal/replay");

		expect(Row.Channel).toBe("sky://terminal/replay");

		const Event = {
			commands: {
				commands: [],
				hasRichCommandDetection: false,
				isWindowsPty: true,
				promptInputModel: null,
			},
			events: [
				{
					cols: 132,
					data: "PTY_REPLAY_SEQ:0\r\nPTY_REPLAY_SEQ:1\r\n",
					rows: 40,
				},
			],
		};

		expect(Row.Map?.({ event: Event, id: 7 })).toEqual({
			event: Event,
			id: 7,
		});
	});

	it("drops malformed replay payloads", () => {
		const Row = LocalPty["onProcessReplay"]!;

		expect(Row.Map?.(undefined)).toBeUndefined();

		expect(Row.Map?.({ id: 7 })).toBeUndefined();

		expect(Row.Map?.({ event: {}, id: 7 })).toBeUndefined();

		expect(Row.Map?.({ event: { events: [] } })).toBeUndefined();
	});
});
