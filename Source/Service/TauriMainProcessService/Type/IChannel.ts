/** Structural VS Code `IChannel` shape: call and listen. */

import type VSCodeEvent from "./VSCodeEvent.js";

export default interface Interface {

	call<T>(
		Command: string,

		Argument?: unknown,

		CancellationToken?: unknown,
	): Promise<T>;

	listen<T>(Event: string, Argument?: unknown): VSCodeEvent<T>;
}
