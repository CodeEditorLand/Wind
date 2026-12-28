/**
 * Memory figures reported by `getProcessMemoryInfo()`.
 */

export default interface Interface {

	/** Private bytes held by the process. */
	readonly private: number;

	/** Resident set size in bytes. */
	readonly residentSet: number;

	/** Shared bytes with other processes. */
	readonly shared: number;
}
