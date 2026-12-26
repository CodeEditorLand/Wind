/** Map a numeric gRPC status to its Connect error code string. */

import gRPCStatus from "../Status/gRPCStatus.js";

export default (Status: number): string => {

	switch (Status) {
		case gRPCStatus.Canceled:
			return "canceled";

		case gRPCStatus.Unknown:
			return "unknown";

		case gRPCStatus.InvalidArgument:
			return "invalid_argument";

		case gRPCStatus.DeadlineExceeded:
			return "deadline_exceeded";

		case gRPCStatus.NotFound:
			return "not_found";

		case gRPCStatus.AlreadyExists:
			return "already_exists";

		case gRPCStatus.PermissionDenied:
			return "permission_denied";

		case gRPCStatus.ResourceExhausted:
			return "resource_exhausted";

		case gRPCStatus.FailedPrecondition:
			return "failed_precondition";

		case gRPCStatus.Aborted:
			return "aborted";

		case gRPCStatus.OutOfRange:
			return "out_of_range";

		case gRPCStatus.Unimplemented:
			return "unimplemented";

		case gRPCStatus.Internal:
			return "internal";

		case gRPCStatus.Unavailable:
			return "unavailable";

		case gRPCStatus.DataLoss:
			return "data_loss";

		case gRPCStatus.Unauthenticated:
			return "unauthenticated";

		default:
			return "unknown";
	}
};
