/** Flush buffered dev-log entries grouped by tag through `RenderDevLog`. */

import State from "../State.js";

import _WarnDevLogSinkFailure from "./_WarnDevLogSinkFailure.js";

declare const __DEV__: boolean | undefined;

export default (): void => {

	if (!(typeof __DEV__ !== "undefined" && __DEV__)) return;

	State.DevLogFlushTimer = null;

	const Batch = State.DevLogBuffer.splice(0, State.DevLogBuffer.length);

	const Dropped = State.DevLogDropped;

	State.DevLogDropped = 0;

	if (Batch.length === 0) return;

	try {
		const Internals = (window as any).__TAURI_INTERNALS__;

		const Invoke =
			(window as any).__TAURI__?.core?.invoke ??
			(window as any).__TAURI__?.invoke ??
			Internals?.invoke;

		if (typeof Invoke !== "function") {
			_WarnDevLogSinkFailure("missing-invoke");

			return;
		}

		if (Dropped > 0) {
			Batch.push({
				Message: `(+${Dropped} entries dropped this flush window)`,

				Tag: Batch[Batch.length - 1]?.Tag ?? "channel-stub",
			});
		}

		const ByTag = new Map<string, string[]>();

		for (const Entry of Batch) {
			const Lines = ByTag.get(Entry.Tag);

			if (Lines) Lines.push(Entry.Message);

			else ByTag.set(Entry.Tag, [Entry.Message]);
		}

		for (const [Tag, Messages] of ByTag) {
			const Message = Messages.join("\n");

			Invoke("RenderDevLog", {
				Message,
				Tag,
				message: Message,
				tag: Tag,
			}).catch((Err: unknown) => {
				_WarnDevLogSinkFailure("invoke", Err);
			});
		}
	} catch (Err) {
		_WarnDevLogSinkFailure("flush", Err);
	}
};
