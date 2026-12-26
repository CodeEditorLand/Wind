/** Whether one gRPC endpoint host is loopback (`127.*`, `localhost`, `::1`). */

export default (Host: string): boolean => {

	const Bare = Host.replace(/^\[|\]$/g, "").toLowerCase();

	return (
		Bare === "localhost" ||
		Bare === "::1" ||
		Bare === "127.0.0.1" ||
		Bare.startsWith("127.")
	);
};
