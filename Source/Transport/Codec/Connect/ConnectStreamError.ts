/** One Connect end-stream error object. */

export default interface Interface {

	readonly Code: string;

	readonly Message: string;

	readonly Details?: readonly unknown[];
}
