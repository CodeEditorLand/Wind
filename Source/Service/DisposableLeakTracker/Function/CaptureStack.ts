/** Capture an allocation stack, or `null` if capture is unavailable. */

export default (): string | null => {

	try {
		const Stack = new Error("Potentially leaked disposable").stack;

		return typeof Stack === "string" && Stack.length > 0 ? Stack : null;
	} catch {
		return null;
	}
};
