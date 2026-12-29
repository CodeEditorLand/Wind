/** Typed error for Mountain's structured coverage-gap response. */

import type CoverageUnavailableReport from "./CoverageUnavailableReport.js";

export default class Class extends Error implements CoverageUnavailableReport {
	/** Discriminant tag naming this error kind. */
	readonly _tag = "CoverageUnavailableError";

	readonly Method: string;

	readonly Route: string;

	readonly Requested: string;

	readonly FellBack: boolean;

	readonly Reason: string;

	readonly Confidence: string;

	readonly Channel: string;

	readonly Claim: string;

	readonly GeneratedGap: string;

	readonly Priority: string;

	readonly Flags: number;

	readonly GapTotal: number;

	constructor(Report: CoverageUnavailableReport, Message: string) {
		super(Message);

		this.name = "CoverageUnavailableError";

		this.Method = Report.Method;

		this.Route = Report.Route;

		this.Requested = Report.Requested;

		this.FellBack = Report.FellBack;

		this.Reason = Report.Reason;

		this.Confidence = Report.Confidence;

		this.Channel = Report.Channel;

		this.Claim = Report.Claim;

		this.GeneratedGap = Report.GeneratedGap;

		this.Priority = Report.Priority;

		this.Flags = Report.Flags;

		this.GapTotal = Report.GapTotal;
	}
}
