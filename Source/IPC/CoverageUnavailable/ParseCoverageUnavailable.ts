/** Parse Mountain's structured `IPC coverage unavailable: ...` error text. */

import type CoverageUnavailableReport from "./CoverageUnavailableReport.js";

export default (Message: string): CoverageUnavailableReport | null => {
	const Start = Message.indexOf("IPC coverage unavailable: ");

	if (Start < 0) return null;

	const Groups =
		/^IPC coverage unavailable: method='(?<Method>.*?)' route=(?<Route>\S+) requested=(?<Requested>\S+) fell_back=(?<FellBack>true|false) reason='(?<Reason>.*)' confidence=(?<Confidence>\S+) channel=(?<Channel>\S+) claim=(?<Claim>\S+) generated_gap=(?<GeneratedGap>\S+) priority=(?<Priority>\S+) flags=0x(?<Flags>[0-9A-Fa-f]+) gap_total=(?<GapTotal>\d+)$/.exec(
			Message.slice(Start),
		)?.groups;

	if (Groups === undefined) return null;

	const Flags = Number.parseInt(Groups["Flags"] ?? "", 16);

	const GapTotal = Number.parseInt(Groups["GapTotal"] ?? "", 10);

	if (!Number.isFinite(Flags) || !Number.isFinite(GapTotal)) return null;

	return {
		Channel: Groups["Channel"] ?? "",

		Claim: Groups["Claim"] ?? "",

		Confidence: Groups["Confidence"] ?? "",

		FellBack: Groups["FellBack"] === "true",

		Flags,

		GapTotal,

		GeneratedGap: Groups["GeneratedGap"] ?? "",

		Method: Groups["Method"] ?? "",

		Priority: Groups["Priority"] ?? "",

		Reason: Groups["Reason"] ?? "",

		Requested: Groups["Requested"] ?? "",

		Route: Groups["Route"] ?? "",
	};
};
