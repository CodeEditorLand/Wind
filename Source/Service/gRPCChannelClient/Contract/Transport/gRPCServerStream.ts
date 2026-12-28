/** A server-streaming subscription returned by a transport. */

export default interface Interface {

	OnEnd(Handler: (Status: number, Message: string) => void): void;

	Dispose(): void;
}
