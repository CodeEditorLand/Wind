/** Parse Mountain's structured `IPC coverage unavailable: ...` error text. */

import type CoverageUnavailableReport from "./CoverageUnavailableReport.js";

const Marker = "IPC coverage unavailable: ";

const Pattern =
	/^IPC coverage unavailable: method='(?<Method>.*?)' route=(?<Route>\S+) requested=(?<Requested>\S+) fell_back=(?<FellBack>true|false) reason='(?<Reason>.*)' confidence=(?<Confidence>\S+) channel=(?<Channel>\S+) claim=(?<Claim>\S+) water_gap=(?<WaterGap>\S+) priority=(?<Priority>\S+) flags=0x(?<Flags>[0-9A-Fa-f]+) gap_total=(?<GapTotal>\d+)$/;

export default (Message: string): CoverageUnavailableReport | null => {

	const Start = Message.indexOf(Marker);

	if (Start < 0) return null;

	const Match = Pattern.exec(Message.slice(Start));

	const Groups = Match?.groups;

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

		Method: Groups["Method"] ?? "",

		Priority: Groups["Priority"] ?? "",

		Reason: Groups["Reason"] ?? "",

		Requested: Groups["Requested"] ?? "",

		Route: Groups["Route"] ?? "",

		WaterGap: Groups["WaterGap"] ?? "",
	};
};
