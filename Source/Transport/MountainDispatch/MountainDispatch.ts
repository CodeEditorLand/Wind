/** The request boundary from Wind's channel bridge to Mountain. */

import type MountainDispatchOptions from "./MountainDispatchOptions.js";

import type MountainDispatchSubscription from "./MountainDispatchSubscription.js";

export default interface Interface {

	/** Send one request and resolve its result. */
	Request<T = unknown>(
		Method: string,

		Params: unknown[],

		Options?: MountainDispatchOptions,
	): Promise<T>;

	/** Whether this dispatch can send requests right now. */
	Available?(): boolean;

	/** Fire-and-forget notification (when the transport has one). */
	Notify?(Method: string, Params?: unknown[]): Promise<void>;

	/** Subscribe to one event channel (when the transport has one). */
	Listen?(
		Event: string,

		Handler: (Payload: unknown) => void,
	): MountainDispatchSubscription;

	/** Release transport resources. */
	Dispose?(): void;
}
