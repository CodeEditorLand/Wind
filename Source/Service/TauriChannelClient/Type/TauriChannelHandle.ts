/** Structural `IChannel` returned by the vanilla `ChannelClient`. */

export default interface Interface {

	call<T>(
		Command: string,

		Argument?: unknown,

		CancellationToken?: unknown,
	): Promise<T>;

	listen<T>(
		Event: string,

		Argument?: unknown,
	): (Listener: (Event: T) => void) => { dispose(): void };
}
