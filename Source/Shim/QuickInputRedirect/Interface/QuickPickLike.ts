/** Minimal quick-pick widget shape used by this redirect. */

import type QuickPickItemLike from "./QuickPickItemLike.js";

export default interface Interface {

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
