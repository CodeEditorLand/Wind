/** Decode a percent-encoded `grpc-message` trailer value. */

export default (Value: string | undefined): string => {

	if (!Value) return "";

	try {
		return decodeURIComponent(Value);
	} catch {
		return Value;
	}
};
