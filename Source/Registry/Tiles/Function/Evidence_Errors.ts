/** Returns every tile ID whose evidence is empty (must be empty). */

import type Tile from "../Type/Tile.js";
import WindTiles from "../Value/WindTiles.js";

export default (): string[] => {
	return WindTiles.filter((Tile) => Tile.Evidence.trim().length === 0).map(
		(Tile) => Tile.ID,
	);
};
