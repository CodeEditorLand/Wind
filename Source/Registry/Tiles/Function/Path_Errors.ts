/** Returns every malformed or duplicate tile ID or empty path (must be empty). */

import type Tile from "../Type/Tile.js";

import { WindTiles } from "../Generated/WindTiles.js";

export default (): string[] => {
	const Errors: string[] = [];

	const Seen = new Set<string>();

	for (const Tile of WindTiles) {
		const Expected = `${Tile.Surface}/${Tile.Method}`;

		if (Tile.ID !== Expected) {
			Errors.push(`${Tile.ID}!=${Expected}`);
		}

		if (Seen.has(Tile.ID)) {
			Errors.push(`duplicate:${Tile.ID}`);
		}

		if (Tile.Path.trim().length === 0) {
			Errors.push(`path:${Tile.ID}`);
		}

		Seen.add(Tile.ID);
	}

	return Errors;
};
