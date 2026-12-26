/** Whether `Dispatch` can send requests right now (a dispatch without `Available` is assumed usable). */

import type { MountainDispatch } from "../../../Transport/MountainDispatch.js";

export default (Dispatch: MountainDispatch): boolean => {

	return Dispatch.Available !== undefined ? Dispatch.Available() : true;
};
