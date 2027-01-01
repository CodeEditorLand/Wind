import type Tile from "../Type/Tile.js";

import { WindTiles } from "../Generated/WindTiles.js";

const Value: ReadonlyMap<string, Tile> = new Map(
	WindTiles.map((Tile) => [`${Tile.Surface}/${Tile.Method}`, Tile]),
);

export default Value;
