/**
 * # Wind/Test/QuickInputRedirect.test.ts: non-empty prompt text for quick-input fallbacks.
 *
 * @module Test/QuickInputRedirect
 *
 * ## Contract
 *
 * - `ShowInputBox` always hands `window.prompt` (and the workbench input box)
 *   a non-empty prompt: explicit prompt, else placeholder, else
 *   `Enter a value:`.
 * - `ShowQuickPick` always hands `window.prompt` (and the workbench picker) a
 *   non-empty title/placeholder: explicit title, else `Select`; explicit
 *   placeholder, else `Select an item:`.
 * - Resolved values keep their existing semantics (string/undefined for input
 *   boxes; label/array/null for quick picks).
 * - `MUST` fail on any violation; no silent skip.
 *
 * ## Limits
 *
 * - Uses a fake `window.prompt` and fake QuickInput widgets; no real
 *   workbench is exercised.
 */

import { afterEach, describe, expect, it, vi } from "vitest";

import ShowInputBox from "../Source/Shim/QuickInputRedirect/Function/ShowInputBox.js";

import ShowQuickPick from "../Source/Shim/QuickInputRedirect/Function/ShowQuickPick.js";

const OriginalWindow = (globalThis as any).window;

const OriginalServices = (globalThis as any).__CEL_SERVICES__;

const InstallWindow = (Prompt: (...Args: any[]) => unknown): void => {

	(globalThis as any).window = { prompt: Prompt };
};

const InstallQuickInput = (QuickInput: unknown): void => {

	(globalThis as any).__CEL_SERVICES__ = { QuickInput };
};

afterEach(() => {
	if (OriginalWindow === undefined) delete (globalThis as any).window;

	else (globalThis as any).window = OriginalWindow;

	if (OriginalServices === undefined)

		delete (globalThis as any).__CEL_SERVICES__;

	else (globalThis as any).__CEL_SERVICES__ = OriginalServices;
});

describe("Wind quick-input window.prompt fallbacks", () => {
	it("passes a non-empty prompt to window.prompt for ShowInputBox", async () => {
		const Prompt = vi.fn(() => "typed");

		InstallWindow(Prompt);

		delete (globalThis as any).__CEL_SERVICES__;

		await ShowInputBox(undefined);

		expect(Prompt).toHaveBeenLastCalledWith("Enter a value:", "");

		await ShowInputBox({ placeHolder: "  ", prompt: "   " });

		expect(Prompt).toHaveBeenLastCalledWith("Enter a value:", "");

		await ShowInputBox({ placeHolder: "Your name", prompt: "  " });

		expect(Prompt).toHaveBeenLastCalledWith("Your name", "");

		await ShowInputBox({
			placeHolder: "ignored",

			prompt: "Enter the project name",

			value: "Land",
		});

		expect(Prompt).toHaveBeenLastCalledWith(
			"Enter the project name",

			"Land",
		);

		expect(await ShowInputBox({})).toBe("typed");

		Prompt.mockReturnValueOnce(null);

		expect(await ShowInputBox({})).toBeUndefined();
	});

	it("passes a non-empty prompt to window.prompt for ShowQuickPick", async () => {
		const Prompt = vi.fn(() => "A");

		InstallWindow(Prompt);

		delete (globalThis as any).__CEL_SERVICES__;

		const Items = [{ label: "A" }, { label: "B" }];

		expect(await ShowQuickPick(Items, {})).toBe("A");

		expect(Prompt).toHaveBeenLastCalledWith("Select: A / B", "A");

		Prompt.mockReturnValueOnce("B");

		expect(
			await ShowQuickPick(Items, { placeHolder: "  ", title: "  " }),
		).toBe("B");

		expect(Prompt).toHaveBeenLastCalledWith("Select: A / B", "A");

		Prompt.mockReturnValueOnce("A");

		expect(await ShowQuickPick(Items, { title: "Pick a target" })).toBe(
			"A",
		);

		expect(Prompt).toHaveBeenLastCalledWith("Pick a target: A / B", "A");

		// No items still yields non-empty prompt text.
		Prompt.mockReturnValueOnce(null);

		expect(await ShowQuickPick([], {})).toBeNull();

		expect(Prompt).toHaveBeenLastCalledWith("Select: ", "");

		// Multi-pick keeps the comma-separated label contract.
		Prompt.mockReturnValueOnce("A, B");

		expect(await ShowQuickPick(Items, { canPickMany: true })).toEqual([
			"A",

			"B",
		]);

		Prompt.mockReturnValueOnce("Unknown");

		expect(await ShowQuickPick(Items, {})).toBeNull();
	});
});

describe("Wind quick-input workbench widget fallbacks", () => {
	it("sets a non-empty prompt on the created input box", async () => {
		const Boxes: any[] = [];

		InstallQuickInput({
			createInputBox: () => {
				let Accept: (() => void) | undefined;

				const Box: any = {
					accept: () => Accept?.(),
					dispose: vi.fn(),
					onDidAccept: (Callback: () => void) => {
						Accept = Callback;
					},
					onDidHide: () => undefined,
					prompt: "",
					show: () => {
						Box.value = "typed";

						Box.accept();
					},
					title: "",
					value: "",
				};

				Boxes.push(Box);

				return Box;
			},
		});

		InstallWindow(vi.fn());

		expect(await ShowInputBox({})).toBe("typed");

		expect(Boxes[0]!.prompt).toBe("Enter a value:");

		expect(await ShowInputBox({ placeHolder: "Name", prompt: "  " })).toBe(
			"typed",
		);

		expect(Boxes[1]!.prompt).toBe("Name");

		expect(Boxes[1]!.placeholder).toBe("Name");
	});

	it("forwards valueSelection and isPassword on the created input box", async () => {
		const Boxes: any[] = [];

		InstallQuickInput({
			createInputBox: () => {
				let Accept: (() => void) | undefined;

				const Box: any = {
					accept: () => Accept?.(),
					dispose: vi.fn(),
					onDidAccept: (Callback: () => void) => {
						Accept = Callback;
					},
					onDidHide: () => undefined,
					password: false,
					prompt: "",
					show: () => {
						Box.accept();
					},
					title: "",
					value: "",
					valueSelection: undefined,
				};

				Boxes.push(Box);

				return Box;
			},
		});

		InstallWindow(vi.fn());

		expect(
			await ShowInputBox({
				ValueSelection: [2, 4],

				isPassword: true,

				value: "hello",
			}),
		).toBe("hello");

		expect(Boxes[0]!.password).toBe(true);

		expect(Boxes[0]!.valueSelection).toEqual([2, 4]);

		// Malformed pairs are refused and the camelCase selection is applied.
		expect(
			await ShowInputBox({ value: "hello", valueSelection: [1] }),
		).toBe("hello");

		expect(Boxes[1]!.password).toBe(false);

		expect(Boxes[1]!.valueSelection).toBeUndefined();

		expect(
			await ShowInputBox({ value: "hello", valueSelection: [0, 3] }),
		).toBe("hello");

		expect(Boxes[2]!.valueSelection).toEqual([0, 3]);
	});

	it("sets a non-empty title and placeholder on the created quick pick", async () => {
		const Pickers: any[] = [];

		InstallQuickInput({
			createQuickPick: () => {
				let Accept: (() => void) | undefined;

				const Picker: any = {
					accept: () => Accept?.(),
					dispose: vi.fn(),
					items: [],
					onDidAccept: (Callback: () => void) => {
						Accept = Callback;
					},
					onDidHide: () => undefined,
					placeholder: "",
					selectedItems: [],
					show: () => {
						Picker.selectedItems = [Picker.items[0]];

						Picker.accept();
					},
					title: "",
				};

				Pickers.push(Picker);

				return Picker;
			},
		});

		InstallWindow(vi.fn());

		expect(await ShowQuickPick([{ label: "A" }], {})).toBe("A");

		expect(Pickers[0]!.title).toBe("Select");

		expect(Pickers[0]!.placeholder).toBe("Select an item:");

		expect(
			await ShowQuickPick([{ label: "A" }], {
				placeHolder: "  ",

				title: "Pick a target",
			}),
		).toBe("A");

		expect(Pickers[1]!.title).toBe("Pick a target");

		expect(Pickers[1]!.placeholder).toBe("Select an item:");
	});
});
