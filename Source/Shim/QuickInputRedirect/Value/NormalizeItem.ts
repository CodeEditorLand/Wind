/** Normalises one wire item into the `IQuickPickItem` shape the workbench expects. */

import type QuickPickItemLike from "../Interface/QuickPickItemLike.js";

export default (Item: unknown): QuickPickItemLike => {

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
