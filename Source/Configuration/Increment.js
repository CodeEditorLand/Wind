/**
 * # Wind/Source/Configuration/Increment.js: the single decision for the `__INCREMENT__` shape
 *
 * @module Wind/Increment
 *
 * ## Contract
 *
 * - `ResolveIncrement(Env) -> string`: returns the `__INCREMENT__` value:
 *   `PRODUCTION-` or `DEVELOPMENT-` followed by `Env.Increment` when non-empty,
 *   else `"Unversioned"` in production or one process-stable base36 stamp in
 *   development.
 * - `MUST` be the only place that decides the prefix and fallback shape:
 *   `Defines.ts` imports it, Worker/Wind `prepublishOnly.sh` run
 *   `Increment.CLI.js`, and the Rust build orchestrators only pass the raw
 *   Rest-tree digest as `Increment`.
 *
 * ## Limits
 *
 * - Does not compute the digest: build orchestrators pass it in `Increment`.
 * - The development stamp is per process, so two processes without a supplied
 *   `Increment` can differ; the digest path is what equalizes a build.
 */

/** One development build stamp per process, used when no Increment is supplied. */
const DevelopmentStamp = Date.now().toString(36);

/**
 * Resolve the `__INCREMENT__` value for the given environment.
 *
 * @param {Readonly<Record<string, string | undefined>>} Env
 * @returns {string}
 */
export function ResolveIncrement(Env) {
	const Production = Env["NODE_ENV"] === "production";

	const Supplied = Env["Increment"]?.trim();

	const Id =
		Supplied && Supplied.length > 0
			? Supplied
			: Production
				? "Unversioned"
				: DevelopmentStamp;

	return `${Production ? "PRODUCTION" : "DEVELOPMENT"}-${Id}`;
}
