/** The subset of `IQuickInputService` this redirect calls. */

import type InputBoxLike from "./InputBoxLike.js";

import type QuickPickLike from "./QuickPickLike.js";

export default interface Interface {

	createQuickPick?: () => QuickPickLike;

	createInputBox?: () => InputBoxLike;
}
