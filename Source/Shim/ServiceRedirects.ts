/**
 * # Wind/Source/Shim/ServiceRedirects.ts: answers swallowed workbench IPC families by forwarding them to Mountain.
 *
 * @module Wind/Shim/ServiceRedirects
 *
 * ## Contract
 *
 * - `RegisterServiceRedirects() -> void` registers one `RedirectBus` handler per generated `ServiceRedirectRows` row (the projection of `Common::Domain::WindBridge::Redirects`): a `Prefix` row rewrites its `Pattern` to `Target` plus the method suffix; an `Exact` row uses `Target` verbatim.
 * - `MountainIPCInvoke` rows forward to the Tauri `MountainIPCInvoke` command with `{ method, params }` unchanged: the `configuration:*`, `keybinding:*`, `notification:*`, `product:*`, `extensionGallery:*` and `extensionsGallery:*` families; `dialog:showOpenDialog`/`showOpenDialog` -> `UserInterface.ShowOpenDialog` and `dialog:showSaveDialog`/`showSaveDialog` -> `UserInterface.ShowSaveDialog`; and `theme:*`/`workbenchTheme:*` -> Mountain's `themes:*` handlers.
 * - `DispatchFrontendCommand` rows forward to Mountain's `DispatchFrontendCommand` Tauri command (the `Track/Effect/CreateEffectForRequest/StatusBar` effect router) with both `Command`/`command` and `Argument`/`argument` spellings: `UnwrapSingleObject` rows unwrap a single non-null, non-array object argument, and `Array` rows pass the parameter array as `Argument` (`$setStatusBarMessage`, `$disposeStatusBarMessage`).
 * - `statusbar:*` maps onto the same effect router's `$statusBar:*` methods: `statusbar:set`/`create`/`set-entry` -> `$statusBar:set-entry`, `statusbar:update` -> `$statusBar:update`, `statusbar:dispose`/`dispose-entry` -> `$statusBar:dispose-entry`, `statusbar:set-message`/`dispose-message` keep their names; the `statusbar:` prefix row maps an unknown suffix to `$statusBar:<suffix>`.
 * - `MUST NOT` throw from a handler: a failed Tauri invoke resolves `undefined`.
 * - Registration is idempotent because `RedirectBus.register` replaces an entry with the same pattern.
 *
 * ## Limits
 *
 * - Unknown `dialog:*` submethods resolve `undefined` (the bus's no-handler fallback).
 * - Unknown `product:*`, `extensionGallery:*` or `extensionsGallery:*` submethods resolve `undefined`: Mountain answers `Method not found` and `InvokeMountain` folds the rejected invoke into `undefined`.
 * - Redirect edges are owned by `Common::Domain::WindBridge::Redirects`; this module only performs the invocation mechanics.
 *
 * Because: the generated SwallowMap routes these families to Wind, but without a RedirectBus handler their calls resolved `undefined`; Mountain owns the matching handlers for configuration/keybinding/notification, the UserInterface dialog methods, the `themes:*` family, the `$statusBar:*`/`$setStatusBarMessage`/`$disposeStatusBarMessage` effect router (`DispatchFrontendCommand`), the `product:*` configuration/system-version family (`Product::ProductRouter`) and the `extensionGallery:*`/`extensionsGallery:*` gallery family (`Extensions::GalleryManifest`).
 */

import { invoke as TauriInvoke } from "@tauri-apps/api/core";

import RedirectBus from "./RedirectBus.js";

import { ServiceRedirectRows } from "./Generated/ServiceRedirects.js";

import type { ServiceRedirectRow } from "./Generated/ServiceRedirects.js";

/** Invoke one Mountain IPC method, folding any failure into `undefined`. */
const InvokeMountain = async (
	Method: string,

	Params: unknown[],
): Promise<unknown> => {
	try {
		return await (
			TauriInvoke as unknown as (
				Command: string,

				Args?: Record<string, unknown>,
			) => Promise<unknown>
		)("MountainIPCInvoke", { method: Method, params: Params });
	} catch {
		return undefined;
	}
};

/** Invoke one Tauri command (e.g. `DispatchFrontendCommand`), folding failures into `undefined`. */
const InvokeTauri = async (
	Command: string,

	Args: Record<string, unknown>,
): Promise<unknown> => {
	try {
		return await (
			TauriInvoke as unknown as (
				Command: string,

				Args?: Record<string, unknown>,
			) => Promise<unknown>
		)(Command, Args);
	} catch {
		return undefined;
	}
};

/** Unwrap a single object argument for a `UnwrapSingleObject` row; every other shape passes the array. */
const UnwrapArgument = (Row: ServiceRedirectRow, Params: unknown[]): unknown => {
	if (
		Row.Argument !== "UnwrapSingleObject" ||
		Params.length !== 1 ||
		Params[0] === null ||
		typeof Params[0] !== "object" ||
		Array.isArray(Params[0])
	) {
		return Params;
	}

	return Params[0];
};

/** Forward one generated redirect row to the transport it names. */
const Forward = (
	Row: ServiceRedirectRow,

	Method: string,

	Params: unknown[],
): Promise<unknown> => {
	const Target =
		Row.Kind === "Exact"
			? Row.Target
			: `${Row.Target}${Method.slice(Row.Pattern.length)}`;

	if (Row.Transport === "DispatchFrontendCommand") {
		const Argument = UnwrapArgument(Row, Params);

		return InvokeTauri("DispatchFrontendCommand", {
			Argument,

			Command: Target,

			argument: Argument,

			command: Target,
		});
	}

	return InvokeMountain(Target, Params);
};

/** Register the Mountain-forwarding handlers for swallowed workbench families. */
export default (): void => {
	for (const Row of ServiceRedirectRows) {
		RedirectBus.register({
			handle: (Method, Params) => Forward(Row, Method, Params),

			pattern: Row.Pattern,
		});
	}
};
