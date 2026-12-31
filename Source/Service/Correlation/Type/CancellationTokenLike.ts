/**
 * Structural mirror of VS Code's `CancellationToken`, so this module does not
 * import the workbench just to name the type. `TauriChannel.call` receives one
 * from the channel clients that pass a token.
 */

type TypeCancellationTokenLike = {
	readonly isCancellationRequested?: boolean;

	onCancellationRequested?: (
		Listener: (Event?: unknown) => void,
	) => { dispose(): void } | undefined;
};

export type { TypeCancellationTokenLike as default };
