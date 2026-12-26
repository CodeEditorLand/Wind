/** The environment `ResolveRoute` reads when no explicit `Env` is passed. */

export default (): Record<string, string | undefined> => {

	const ImportMetaEnv =
		(import.meta as unknown as { env?: Record<string, string | undefined> })
			.env ?? {};

	return {
		...((): Record<string, string | undefined> => {
			try {
				return (
					(
						globalThis as {
							process?: { env?: Record<string, string> };
						}
					).process?.env ?? {}
				);
			} catch {
				return {};
			}
		})(),
		...ImportMetaEnv,
	};
};
