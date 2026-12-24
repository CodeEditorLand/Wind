/** Structural VS Code `Event` shape: subscribe, return a disposable. */

export default interface Interface <T> {
	(Listener: (Event: T) => void): { dispose(): void };
}
