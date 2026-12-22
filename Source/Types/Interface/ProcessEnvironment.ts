/**
 * # Wind/Source/Types/Interface/ProcessEnvironment.ts: string-to-string environment map exposed to the sandbox.
 *
 * @module Types/Interface/ProcessEnvironment
 *
 * @category Interface
 *
 * ## Contract
 *
 * - Maps an environment variable name to its string value or `undefined` when unset.
 *
 * ## Limits
 *
 * - Interface only; it performs no lookup or coercion.
 */

/**
 * Environment variables accessible from the sandboxed process.
 */
export interface ProcessEnvironment {

	/** Value for a variable name, or `undefined` when unset. */
	readonly [key: string]: string | undefined;
}
