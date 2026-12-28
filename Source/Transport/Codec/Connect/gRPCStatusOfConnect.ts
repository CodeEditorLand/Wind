/** Map a Connect error code string back to its numeric gRPC status. */

import gRPCStatus from "../Status/gRPCStatus.js";

export default (Code: string): number => {

	switch (Code) {
		case "canceled":
			return gRPCStatus.Canceled;

		case "invalid_argument":
			return gRPCStatus.InvalidArgument;

		case "deadline_exceeded":
			return gRPCStatus.DeadlineExceeded;

		case "not_found":
			return gRPCStatus.NotFound;

		case "already_exists":
			return gRPCStatus.AlreadyExists;

		case "permission_denied":
			return gRPCStatus.PermissionDenied;

		case "resource_exhausted":
			return gRPCStatus.ResourceExhausted;

		case "failed_precondition":
			return gRPCStatus.FailedPrecondition;

		case "aborted":
			return gRPCStatus.Aborted;

		case "out_of_range":
			return gRPCStatus.OutOfRange;

		case "unimplemented":
			return gRPCStatus.Unimplemented;

		case "internal":
			return gRPCStatus.Internal;

		case "unavailable":
			return gRPCStatus.Unavailable;

		case "data_loss":
			return gRPCStatus.DataLoss;

		case "unauthenticated":
			return gRPCStatus.Unauthenticated;

		default:
			return gRPCStatus.Unknown;
	}
};
