/** Minimal VSCode-compatible `process` surface backed by browser-safe values. */

export default interface Interface {

	platform: string;

	arch: string;

	type: string;

	execPath: string;

	env: Record<string, string>;

	cwd: () => string;

	versions: { node: string; chrome: string; electron: string };

	on: (Type: string, Callback: (...Args: unknown[]) => void) => void;

	getProcessMemoryInfo: () => Promise<{
		private: number;

		residentSet: number;

		shared: number;
	}>;

	shellEnv: () => Promise<Record<string, string>>;
}
