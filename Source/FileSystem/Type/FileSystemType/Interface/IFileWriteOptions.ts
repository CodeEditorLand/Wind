/**
 * Options for writing to files
 */

export default interface Interface {

	/** If true, create the file if it doesn't exist */
	readonly create: boolean;

	/** If true, overwrite existing file */
	readonly overwrite: boolean;
}
