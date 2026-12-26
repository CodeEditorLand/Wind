/** Extra route axes beyond the five core dimensions. */

import type HostMode from "../Dimension/HostMode.js";

import type WindowMode from "../Dimension/WindowMode.js";

import type WorkspaceMode from "../Dimension/WorkspaceMode.js";

export default interface Interface {

	/** Window count mode: `Multi` = R35 multi-window. */
	readonly Windows: WindowMode;

	/** Workspace count mode: `Multi` = R36 multi-workspace. */
	readonly Workspace: WorkspaceMode;

	/** Extension-host count mode: `Multi` = R16/R37 multi-host. */
	readonly Hosts: HostMode;

	/** Offline/PWA route: `true` = R40 offline cache. */
	readonly Offline: boolean;
}
