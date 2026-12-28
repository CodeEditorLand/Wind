/** Best-effort id recovery from a raw frame that failed `JSON.parse`. */

export default (Raw: unknown): number | null => {

	if (typeof Raw !== "string") return null;

	const Match = /"id"\s*:\s*(-?\d+)/.exec(Raw);

	if (!Match) return null;

	const ID = Number(Match[1]);

	return Number.isFinite(ID) ? ID : null;
};
