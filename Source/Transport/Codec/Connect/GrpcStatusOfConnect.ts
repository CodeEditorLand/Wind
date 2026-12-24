/** Map a Connect error code string back to its numeric gRPC status. */

import GrpcStatus from "../Status/GrpcStatus.js";

export default (Code: string): number => {
	switch (Code) {
		case "canceled":
			return GrpcStatus.Canceled;

		case "invalid_argument":
			return GrpcStatus.InvalidArgument;

		case "deadline_exceeded":
			return GrpcStatus.DeadlineExceeded;

		case "not_found":
			return GrpcStatus.NotFound;

		case "already_exists":
			return GrpcStatus.AlreadyExists;

		case "permission_denied":
			return GrpcStatus.PermissionDenied;

		case "resource_exhausted":
			return GrpcStatus.ResourceExhausted;

		case "failed_precondition":
			return GrpcStatus.FailedPrecondition;

		case "aborted":
			return GrpcStatus.Aborted;

		case "out_of_range":
			return GrpcStatus.OutOfRange;

		case "unimplemented":
			return GrpcStatus.Unimplemented;

		case "internal":
			return GrpcStatus.Internal;

		case "unavailable":
			return GrpcStatus.Unavailable;

		case "data_loss":
			return GrpcStatus.DataLoss;

		case "unauthenticated":
			return GrpcStatus.Unauthenticated;

		default:
			return GrpcStatus.Unknown;
	}
};
