/**
 * True only when the dev-only flag was baked in as `true`.
 * `typeof` guards the case where the define was never applied (SSR, tsc).
 */

declare const __TRACK_DISPOSABLES__: boolean | undefined;

export default (): boolean => {

	try {
		return (
			typeof __TRACK_DISPOSABLES__ !== "undefined" &&
			__TRACK_DISPOSABLES__ === true
		);
	} catch {
		return false;
	}
};
