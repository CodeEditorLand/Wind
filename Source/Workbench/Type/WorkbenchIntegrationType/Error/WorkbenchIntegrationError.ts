/**
 * Base error type for workbench integration
 */

import WorkbenchIntegrationErrorCode from "./WorkbenchIntegrationErrorCode.js";

export default class Class extends Error {

	constructor(
		message: string,

		/** Machine-readable code naming the failed integration step. */
		public readonly code: WorkbenchIntegrationErrorCode,
	) {
		super(message);

		this.name = "WorkbenchIntegrationError";
	}
}
