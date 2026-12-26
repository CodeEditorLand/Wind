/** One Wind bridge tile row. */

import type Kind from "./Kind.js";

export default interface Interface {

	readonly ID: string;

	readonly Surface: string;

	readonly Method: string;

	readonly Kind: Kind;

	readonly Path: string;

	readonly Evidence: string;
}
