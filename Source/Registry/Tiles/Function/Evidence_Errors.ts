/** Returns every tile ID whose evidence is empty (must be empty). */

import { WindTiles } from "../Generated/WindTiles.js";

export default (): string[] => {
	return WindTiles.filter((Tile) => Tile.Evidence.trim().length === 0).map(
		(Tile) => Tile.ID,
	);
};
