/** Parse gRPC-Web trailer header text (`key: value\r\n` lines) into a lowercase record. */

export default (Text: string): Record<string, string> => {
	const Out: Record<string, string> = {};

	for (const Line of Text.split(/\r?\n/)) {
		const Index = Line.indexOf(":");

		if (Index <= 0) continue;

		const Key = Line.slice(0, Index).trim().toLowerCase();

		const Value = Line.slice(Index + 1).trim();

		if (Key.length > 0) Out[Key] = Value;
	}

	return Out;
};
