/** Map a numeric gRPC status to its Connect error code string. */

import GrpcStatus from "../Status/GrpcStatus.js";

export default (Status: number): string => {
	switch (Status) {
		case GrpcStatus.Canceled:
			return "canceled";

		case GrpcStatus.Unknown:
			return "unknown";

		case GrpcStatus.InvalidArgument:
			return "invalid_argument";

		case GrpcStatus.DeadlineExceeded:
			return "deadline_exceeded";

		case GrpcStatus.NotFound:
			return "not_found";

		case GrpcStatus.AlreadyExists:
			return "already_exists";

		case GrpcStatus.PermissionDenied:
			return "permission_denied";

		case GrpcStatus.ResourceExhausted:
			return "resource_exhausted";

		case GrpcStatus.FailedPrecondition:
			return "failed_precondition";

		case GrpcStatus.Aborted:
			return "aborted";

		case GrpcStatus.OutOfRange:
			return "out_of_range";

		case GrpcStatus.Unimplemented:
			return "unimplemented";

		case GrpcStatus.Internal:
			return "internal";

		case GrpcStatus.Unavailable:
			return "unavailable";

		case GrpcStatus.DataLoss:
			return "data_loss";

		case GrpcStatus.Unauthenticated:
			return "unauthenticated";

		default:
			return "unknown";
	}
};
