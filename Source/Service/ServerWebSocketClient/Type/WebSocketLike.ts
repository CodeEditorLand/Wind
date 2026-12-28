/** Minimal WebSocket surface the client needs. */

export default interface Interface {

	binaryType: string;

	readyState: number;

	send(Data: ArrayBufferView | ArrayBuffer): void;

	close(): void;

	onopen: (() => void) | null;

	onmessage: ((Event: { data: unknown }) => void) | null;

	onclose: (() => void) | null;

	onerror: ((Event: unknown) => void) | null;
}
