/** Convert an unknown thrown value to a string without throwing. */

export default (Value: unknown): string => {

	try {
		return String(Value);
	} catch {
		return "[unprintable error]";
	}
};
