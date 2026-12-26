/** Registers the `quickInput:*` RedirectBus handlers; idempotent per pattern. */

import ShowInputBox from "./ShowInputBox.js";

import ShowQuickPick from "./ShowQuickPick.js";

import RedirectBus from "../../RedirectBus.js";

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
