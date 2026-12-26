/** Returns the tile row for a `Surface` + `Method` pair, or `undefined`. */

import ByKey from "../Value/ByKey.js";

import type Tile from "../Type/Tile.js";

export default (
	Surface: string,

	Method: string,
): Tile | undefined => {

	return ByKey.get(`${Surface}/${Method}`);
};
