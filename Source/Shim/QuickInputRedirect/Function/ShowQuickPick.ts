/**
 * Shows a quick pick and resolves the selected label(s), or `null` on dismiss.
 */

import NormalizeItem from "../Value/NormalizeItem.js";

import QuickInput from "../Value/QuickInput.js";

import type QuickPickOptionsLike from "../Interface/QuickPickOptionsLike.js";

export default async (
	Items: unknown,

	Options: unknown,
): Promise<unknown> => {

	const List = Array.isArray(Items) ? Items : [];

	const Raw = (Options ?? {}) as QuickPickOptionsLike;

	const CanPickMany = !!(Raw.CanPickMany ?? Raw.canPickMany);

	const Title = String(Raw.Title ?? Raw.title ?? "").trim() || "Select";

	const QI = QuickInput();

	if (QI && typeof QI.createQuickPick === "function") {
		try {
			const Picker = QI.createQuickPick();

			Picker.placeholder =
				String(
					Raw.PlaceHolder ?? Raw.placeHolder ?? Raw.placeholder ?? "",
				).trim() || "Select an item:";

			Picker.title = Title;

			const Step = Raw.Step ?? Raw.step;

			if (Step !== undefined) Picker.step = Step;

			const TotalSteps = Raw.TotalSteps ?? Raw.totalSteps;

			if (TotalSteps !== undefined) Picker.totalSteps = TotalSteps;

			Picker.matchOnDescription = !!(
				Raw.MatchOnDescription ?? Raw.matchOnDescription
			);

			Picker.matchOnDetail = !!(Raw.MatchOnDetail ?? Raw.matchOnDetail);

			Picker.canSelectMany = CanPickMany;

			Picker.ignoreFocusOut = !!(
				Raw.IgnoreFocusOut ?? Raw.ignoreFocusOut
			);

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
		`${Title}: ${Labels.join(" / ")}`,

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
