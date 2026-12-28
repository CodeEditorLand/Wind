/** One catalogued route. */

import type CatalogShape from "./CatalogShape.js";

import type CatalogStatus from "./CatalogStatus.js";

import type { RouteAxes } from "../../Route.js";

export default interface Interface {

	readonly ID: string;

	readonly Title: string;

	readonly Shape: CatalogShape;

	readonly Axes?: Partial<RouteAxes>;

	readonly Status: CatalogStatus;

	readonly Notes: string;
}
