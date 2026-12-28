/** Build the Tauri invoke dispatch (the default `MountainDispatch`). */

import TauriMountainDispatch from "./TauriMountainDispatch.js";

import type { InvokeFn } from "../../Correlation.js";

import type { MountainDispatch } from "../../../Transport/MountainDispatch.js";

export default (
	ResolveInvokeFn?: () => InvokeFn | undefined,
): MountainDispatch => {

	return new TauriMountainDispatch(ResolveInvokeFn);
};
