/** Structural VS Code `Event` shape. */

export default interface Interface <T> {
	(Listener: (Event: T) => void): { dispose(): void };
}
