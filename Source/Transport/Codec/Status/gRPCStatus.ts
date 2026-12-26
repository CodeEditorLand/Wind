/** gRPC status codes used across the wire. */

const Value = {

	Aborted: 10,

	AlreadyExists: 6,

	Canceled: 1,

	DataLoss: 15,

	DeadlineExceeded: 4,

	FailedPrecondition: 9,

	Internal: 13,

	InvalidArgument: 3,

	NotFound: 5,

	Ok: 0,

	OutOfRange: 11,

	PermissionDenied: 7,

	ResourceExhausted: 8,

	Unauthenticated: 16,

	Unavailable: 14,

	Unimplemented: 12,

	Unknown: 2,
} as const;

export default Value;
