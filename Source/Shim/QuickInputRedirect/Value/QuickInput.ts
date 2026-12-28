/** Resolves the live QuickInput service from the workbench accessor, or `undefined`. */

import type QuickInputServiceLike from "../Interface/QuickInputServiceLike.js";

export default (): QuickInputServiceLike | undefined => {

	try {
		return (globalThis as any).__CEL_SERVICES__?.QuickInput;
	} catch {
		return undefined;
	}
};
