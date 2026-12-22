/**
 * # Wind/Source/Shim/QuickInputRedirect.ts: answers the swallowed `quickInput:*` IPC calls through the workbench QuickInput service.
 *
 * @module Wind/Shim/QuickInputRedirect
 *
 * ## Contract
 *
 * - `RegisterQuickInputRedirect() -> void` registers RedirectBus handlers for `quickInput:showQuickPick` and `quickInput:showInputBox`.
 * - `ShowQuickPick(Items, Options) -> Promise<unknown>` prefers `__CEL_SERVICES__.QuickInput.createQuickPick()`; it resolves the selected label (or the selected labels array when `canPickMany` is true), and `null` when dismissed. It falls back to `window.prompt` when the service is unavailable.
 * - `ShowInputBox(Options) -> Promise<unknown>` prefers `__CEL_SERVICES__.QuickInput.createInputBox()`; it resolves the entered string, and `undefined` when dismissed. It falls back to `window.prompt` when the service is unavailable.
 * - `MUST NOT` throw from a handler: a missing service or a failed show falls back to the prompt path and then to the dismissed value.
 *
 * ## Limits
 *
 * - Does not implement the live `createQuickPick` / `createInputBox` session RPCs (`$createOrUpdate`, `$setItems`, `$show`, ...); those are extension-host main-thread calls that never reach Wind.
 * - Does not validate item or option shapes; fields are read through structural casts.
 * - The DOM `window.prompt` fallback is blocking and ignores title, step and validation options.
 *
 * Because: SwallowMap declares `quickInput:` as Native/Wind, so the workbench's quick-input IPC calls are swallowed before Mountain; without a RedirectBus handler they resolved `undefined` and no picker ever opened.
 */

import { RedirectBus } from "./RedirectBus.js";

/** Minimal quick-pick item shape accepted from the workbench. */
interface QuickPickItemLike {

	label: string;

	description?: unknown;

	detail?: unknown;

	picked?: boolean;

	alwaysShow?: boolean;
}

/** Minimal quick-pick widget shape used by this redirect. */
interface QuickPickLike {

	placeholder?: string;

	title?: string;

	step?: number;

	totalSteps?: number;

	matchOnDescription?: boolean;

	matchOnDetail?: boolean;

	canSelectMany?: boolean;

	ignoreFocusOut?: boolean;

	items: QuickPickItemLike[];

	selectedItems: QuickPickItemLike[];

	dispose: () => void;

	onDidAccept: (Callback: () => void) => void;

	onDidHide: (Callback: () => void) => void;

	show: () => void;
}

/** Minimal input-box widget shape used by this redirect. */
interface InputBoxLike {

	placeholder?: string;

	prompt?: string;

	value?: string;

	password?: boolean;

	title?: string;

	step?: number;

	totalSteps?: number;

	ignoreFocusOut?: boolean;

	dispose: () => void;

	onDidAccept: (Callback: () => void) => void;

	onDidHide: (Callback: () => void) => void;

	show: () => void;
}

/** The subset of `IQuickInputService` this redirect calls. */
interface QuickInputServiceLike {

	createQuickPick?: () => QuickPickLike;

	createInputBox?: () => InputBoxLike;
}

/** Options accepted by `quickInput:showQuickPick` (camelCase and PascalCase). */
interface QuickPickOptionsLike {

	PlaceHolder?: string;

	placeHolder?: string;

	placeholder?: string;

	Title?: string;

	title?: string;

	Step?: number;

	step?: number;

	TotalSteps?: number;

	totalSteps?: number;

	MatchOnDescription?: boolean;

	matchOnDescription?: boolean;

	MatchOnDetail?: boolean;

	matchOnDetail?: boolean;

	CanPickMany?: boolean;

	canPickMany?: boolean;

	IgnoreFocusOut?: boolean;

	ignoreFocusOut?: boolean;
}

/** Options accepted by `quickInput:showInputBox` (camelCase and PascalCase). */
interface InputBoxOptionsLike {

	Prompt?: string;

	prompt?: string;

	PlaceHolder?: string;

	placeHolder?: string;

	placeholder?: string;

	Value?: string;

	value?: string;

	Password?: boolean;

	password?: boolean;

	Title?: string;

	title?: string;

	Step?: number;

	step?: number;

	TotalSteps?: number;

	totalSteps?: number;

	IgnoreFocusOut?: boolean;

	ignoreFocusOut?: boolean;
}

/** Resolves the live QuickInput service from the workbench accessor, or `undefined`. */
const QuickInput = (): QuickInputServiceLike | undefined => {

	try {
		return (globalThis as any).__CEL_SERVICES__?.QuickInput;
	} catch {
		return undefined;
	}
};

/** Normalises one wire item into the `IQuickPickItem` shape the workbench expects. */
const NormalizeItem = (Item: unknown): QuickPickItemLike => {

	const Raw = (Item ?? {}) as {
		label?: unknown;

		description?: unknown;

		detail?: unknown;

		picked?: unknown;

		alwaysShow?: unknown;
	};

	return {
		alwaysShow: !!Raw.alwaysShow,

		description: Raw.description,

		detail: Raw.detail,

		label: typeof Item === "string" ? Item : String(Raw.label ?? ""),

		picked: !!Raw.picked,
	};
};

/**
 * Shows a quick pick and resolves the selected label(s), or `null` on dismiss.
 */
export const ShowQuickPick = async (
	Items: unknown,

	Options: unknown,
): Promise<unknown> => {

	const List = Array.isArray(Items) ? Items : [];

	const Raw = (Options ?? {}) as QuickPickOptionsLike;

	const CanPickMany = !!(Raw.CanPickMany ?? Raw.canPickMany);

	const QI = QuickInput();

	if (QI && typeof QI.createQuickPick === "function") {
		try {
			const Picker = QI.createQuickPick();

			Picker.placeholder = String(
				Raw.PlaceHolder ?? Raw.placeHolder ?? Raw.placeholder ?? "",
			);

			Picker.title = String(Raw.Title ?? Raw.title ?? "");

			Picker.step = Raw.Step ?? Raw.step;

			Picker.totalSteps = Raw.TotalSteps ?? Raw.totalSteps;

			Picker.matchOnDescription = !!(
				Raw.MatchOnDescription ?? Raw.matchOnDescription
			);

			Picker.matchOnDetail = !!(Raw.MatchOnDetail ?? Raw.matchOnDetail);

			Picker.canSelectMany = CanPickMany;

			Picker.ignoreFocusOut = !!(Raw.IgnoreFocusOut ?? Raw.ignoreFocusOut);

			Picker.items = List.map(NormalizeItem);

			return await new Promise<unknown>((Resolve) => {
				let Settled = false;

				const Finish = (Value: unknown): void => {
					if (Settled) return;

					Settled = true;

					try {
						Picker.dispose();
					} catch {
						/* widget may already be disposed */
					}

					Resolve(Value);
				};

				Picker.onDidAccept(() => {
					const Selected = Picker.selectedItems ?? [];

					Finish(
						CanPickMany
							? Selected.map((Each) => Each.label)
							: (Selected[0]?.label ?? null),
					);
				});

				Picker.onDidHide(() => Finish(null));

				Picker.show();
			});
		} catch {
			/* fall through to the prompt path */
		}
	}

	// Prompt fallback: one label at a time, comma-separated for multi-pick.
	if (typeof window === "undefined" || typeof window.prompt !== "function") {
		return null;
	}

	const Labels = List.map((Each) => NormalizeItem(Each).label);

	const Answer = window.prompt(
		`${Raw.Title ?? Raw.title ?? "Select"}: ${Labels.join(" / ")}`,

		Labels[0] ?? "",
	);

	if (Answer === null || Answer === undefined) return null;

	if (CanPickMany) {
		return Answer.split(",")
			.map((Each) => Each.trim())
			.filter((Each) => Labels.includes(Each));
	}

	return Labels.includes(Answer) ? Answer : null;
};

/**
 * Shows an input box and resolves the entered text, or `undefined` on dismiss.
 */
export const ShowInputBox = async (Options: unknown): Promise<unknown> => {

	const Raw = (Options ?? {}) as InputBoxOptionsLike;

	const Prompt = String(Raw.Prompt ?? Raw.prompt ?? "");

	const PlaceHolder = String(
		Raw.PlaceHolder ?? Raw.placeHolder ?? Raw.placeholder ?? "",
	);

	const Value = String(Raw.Value ?? Raw.value ?? "");

	const QI = QuickInput();

	if (QI && typeof QI.createInputBox === "function") {
		try {
			const Box = QI.createInputBox();

			Box.placeholder = PlaceHolder;

			Box.prompt = Prompt || PlaceHolder;

			Box.value = Value;

			Box.password = !!(Raw.Password ?? Raw.password);

			Box.title = String(Raw.Title ?? Raw.title ?? "");

			Box.step = Raw.Step ?? Raw.step;

			Box.totalSteps = Raw.TotalSteps ?? Raw.totalSteps;

			Box.ignoreFocusOut = !!(Raw.IgnoreFocusOut ?? Raw.ignoreFocusOut);

			return await new Promise<unknown>((Resolve) => {
				let Settled = false;

				const Finish = (Result: unknown): void => {
					if (Settled) return;

					Settled = true;

					try {
						Box.dispose();
					} catch {
						/* widget may already be disposed */
					}

					Resolve(Result);
				};

				Box.onDidAccept(() => Finish(Box.value ?? ""));

				Box.onDidHide(() => Finish(undefined));

				Box.show();
			});
		} catch {
			/* fall through to the prompt path */
		}
	}

	if (typeof window === "undefined" || typeof window.prompt !== "function") {
		return undefined;
	}

	const Answer = window.prompt(Prompt || PlaceHolder, Value);

	return Answer === null ? undefined : Answer;
};

/** Registers the `quickInput:*` RedirectBus handlers; idempotent per pattern. */
export default (): void => {

	RedirectBus.register({
		handle: (_Method, Params) => ShowQuickPick(Params[0], Params[1]),

		pattern: "quickInput:showQuickPick",
	});

	RedirectBus.register({
		handle: (_Method, Params) => ShowInputBox(Params[0]),

		pattern: "quickInput:showInputBox",
	});
};
