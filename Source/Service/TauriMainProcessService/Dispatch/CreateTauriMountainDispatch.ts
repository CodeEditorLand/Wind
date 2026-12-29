/** Build the Tauri invoke dispatch (the default `MountainDispatch`). */

import type { MountainDispatch } from "../../../Transport/MountainDispatch.js";

import type { InvokeFn } from "../../Correlation.js";

import TauriMountainDispatch from "./TauriMountainDispatch.js";

export default (
	ResolveInvokeFn?: () => InvokeFn | undefined,
): MountainDispatch => {
	return new TauriMountainDispatch(ResolveInvokeFn);
};
