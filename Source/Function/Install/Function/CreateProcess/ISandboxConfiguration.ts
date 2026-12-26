/** Configuration accepted by `CreateProcess`; `userEnv` seeds the sandbox environment. */

export default interface Interface {

	userEnv?: Record<string, string>;

	zoomLevel?: number;

	/** Host platform identifier reported by Mountain (`win32`, `darwin`, `linux`, ...). */
	platform?: string;

	/** Host CPU architecture reported by Mountain (`x64`, `arm64`, ...). */
	arch?: string;

	/** Host executable path reported by Mountain. */
	execPath?: string;

	/** Host working directory reported by Mountain. */
	cwd?: string;

	/** Host `VSCODE_CWD` reported by Mountain. */
	VSCODE_CWD?: string;

	/** Host version strings reported by Mountain (`node`, `chrome`, `electron`, ...). */
	versions?: Record<string, string>;

	[key: string]: unknown;
}
