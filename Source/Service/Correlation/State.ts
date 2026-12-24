/** Per-document correlation state: monotonic counter and random salt. */
const Value = {
	Counter: 0,

	Salt: ((): string => {
		try {
			const Bytes = new Uint8Array(4);

			crypto.getRandomValues(Bytes);

			return Array.from(Bytes, (B) => B.toString(16).padStart(2, "0")).join(
				"",
			);
		} catch {
			return Math.random().toString(16).slice(2, 10);
		}
	})(),
};

export default Value;
