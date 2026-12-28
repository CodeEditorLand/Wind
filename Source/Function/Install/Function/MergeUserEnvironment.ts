/**
 * # Wind/Source/Function/Install/Function/MergeUserEnvironment.ts: case-aware overlay of host variables on default user environment entries.
 *
 * @module Function/Install/Function/MergeUserEnvironment
 *
 * ## Contract
 *
 * - `default(DefaultEnvironment, HostEnvironment?, IsWindowsHost) -> Record<string, string>`: returns a fresh map containing every default entry overlaid by the host entries. A non-string host value is ignored.
 * - When `IsWindowsHost` is true, keys compare ASCII case-insensitively: a host entry removes every default (or earlier host) entry whose name differs only by case and is stored under the host's spelling. Windows variable names are case-insensitive, so a host `Path` must replace a fallback `PATH` instead of coexisting with it as a second key.
 * - When `IsWindowsHost` is false, keys stay case-sensitive and host entries only overwrite an identical spelling.
 * - `MUST NOT` mutate `DefaultEnvironment` or `HostEnvironment`.
 * - `MUST` preserve every non-conflicting default entry (`HOME`, `USER`, `VSCODE_DEV`, ...).
 *
 * ## Limits
 *
 * - Case folding is `toLowerCase()` over the whole key; environment names are ASCII by Windows convention.
 * - The overlay is shallow: values are copied verbatim, never expanded or joined.
 */

export default (
	DefaultEnvironment: Record<string, string>,

	HostEnvironment: Record<string, string> | undefined,

	IsWindowsHost: boolean,
): Record<string, string> => {

	const Merged: Record<string, string> = { ...DefaultEnvironment };

	if (!HostEnvironment) return Merged;

	for (const Key of Object.keys(HostEnvironment)) {
		const Value = HostEnvironment[Key];

		if (typeof Value !== "string") continue;

		if (IsWindowsHost) {
			const Folded = Key.toLowerCase();

			for (const Existing of Object.keys(Merged)) {
				if (Existing !== Key && Existing.toLowerCase() === Folded) {
					delete Merged[Existing];
				}
			}
		}

		Merged[Key] = Value;
	}

	return Merged;
};
