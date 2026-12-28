/**
 * Shows an input box and resolves the entered text, or `undefined` on dismiss.
 */

import type InputBoxOptionsLike from "../Interface/InputBoxOptionsLike.js";

import QuickInput from "../Value/QuickInput.js";

export default async (Options: unknown): Promise<unknown> => {

	const Raw = (Options ?? {}) as InputBoxOptionsLike;

	const Prompt = String(Raw.Prompt ?? Raw.prompt ?? "").trim();

	const PlaceHolder = String(
		Raw.PlaceHolder ?? Raw.placeHolder ?? Raw.placeholder ?? "",
	).trim();

	const DefaultPrompt = "Enter a value:";

	const Value = String(Raw.Value ?? Raw.value ?? "");

	const QI = QuickInput();

	if (QI && typeof QI.createInputBox === "function") {
		try {
			const Box = QI.createInputBox();

			Box.placeholder = PlaceHolder;

			Box.prompt = Prompt || PlaceHolder || DefaultPrompt;

			Box.value = Value;

			Box.password = !!(Raw.Password ?? Raw.password ?? Raw.isPassword);

			const ValueSelection = Raw.ValueSelection ?? Raw.valueSelection;

			if (
				Array.isArray(ValueSelection) &&
				ValueSelection.length === 2 &&
				ValueSelection.every(
					(Offset: unknown) =>
						typeof Offset === "number" &&
						Number.isInteger(Offset) &&
						Offset >= 0,
				)
			) {
				Box.valueSelection = ValueSelection as [number, number];
			}

			Box.title = String(Raw.Title ?? Raw.title ?? "");

			const Step = Raw.Step ?? Raw.step;

			if (Step !== undefined) Box.step = Step;

			const TotalSteps = Raw.TotalSteps ?? Raw.totalSteps;

			if (TotalSteps !== undefined) Box.totalSteps = TotalSteps;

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

	const Answer = window.prompt(
		Prompt || PlaceHolder || DefaultPrompt,

		Value,
	);

	return Answer === null ? undefined : Answer;
};
