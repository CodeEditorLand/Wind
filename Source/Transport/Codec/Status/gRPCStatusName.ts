/** Human-readable name for each numeric gRPC status. */

const Value: Readonly<Record<number, string>> = {

	0: "OK",

	1: "CANCELLED",

	10: "ABORTED",

	11: "OUT_OF_RANGE",

	12: "UNIMPLEMENTED",

	13: "INTERNAL",

	14: "UNAVAILABLE",

	15: "DATA_LOSS",

	16: "UNAUTHENTICATED",

	2: "UNKNOWN",

	3: "INVALID_ARGUMENT",

	4: "DEADLINE_EXCEEDED",

	5: "NOT_FOUND",

	6: "ALREADY_EXISTS",

	7: "PERMISSION_DENIED",

	8: "RESOURCE_EXHAUSTED",

	9: "FAILED_PRECONDITION",
};

export default Value;
