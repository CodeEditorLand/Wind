/**
 * Workbench initialization state with metadata
 */

import WorkbenchState from "./WorkbenchState.js";

export default interface Interface {

	/** Current state enum value */
	readonly state: WorkbenchState;

	/** Timestamp when state was last updated */
	readonly lastUpdated: number;
}
