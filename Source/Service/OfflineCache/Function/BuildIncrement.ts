/** Build increment from the `__INCREMENT__` define, or `"Unversioned"`. */

declare const __INCREMENT__: string;

export default (): string => {

	if (typeof __INCREMENT__ === "string" && __INCREMENT__.length > 0) {
		return __INCREMENT__;
	}

	return "Unversioned";
};
