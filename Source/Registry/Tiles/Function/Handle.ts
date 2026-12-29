/** Returns the tile row for a `Surface` + `Method` pair, or `undefined`. */

import type Tile from "../Type/Tile.js";

import ByKey from "../Value/ByKey.js";

export default (
	Surface: string,

	Method: string,
): Tile | undefined => {
	return ByKey.get(`${Surface}/${Method}`);
};
