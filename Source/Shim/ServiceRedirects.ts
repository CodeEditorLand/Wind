/**
 * # Wind/Source/Shim/ServiceRedirects.ts: answers swallowed workbench IPC families by forwarding them to Mountain.
 *
 * @module Wind/Shim/ServiceRedirects
 *
 * ## Contract
 *
 * - `RegisterServiceRedirects() -> void` registers RedirectBus handlers for `configuration:*`, `keybinding:*`, `notification:*`, `product:*`, `extensionGallery:*` and `extensionsGallery:*` that forward the intercepted method and parameter array unchanged to `MountainIPCInvoke`.
 * - `dialog:showOpenDialog` and `showOpenDialog` map to `UserInterface.ShowOpenDialog`; `dialog:showSaveDialog` and `showSaveDialog` map to `UserInterface.ShowSaveDialog`.
 * - `$setStatusBarMessage` and `$disposeStatusBarMessage` forward to Mountain's `DispatchFrontendCommand` Tauri command (the `Track/Effect/CreateEffectForRequest/StatusBar` effect router), with the parameter array as `Argument`.
 * - `statusbar:*` maps onto the same effect router's `$statusBar:*` methods: `statusbar:set`/`create`/`set-entry` -> `$statusBar:set-entry`, `statusbar:update` -> `$statusBar:update`, `statusbar:dispose`/`dispose-entry` -> `$statusBar:dispose-entry`, `statusbar:set-message`/`dispose-message` keep their names; an unknown suffix maps to `$statusBar:<suffix>`.
 * - `theme:*` and `workbenchTheme:*` are aliases of Mountain's real `themes:*` handlers (`themes:getActive`, `themes:list`, `themes:set`, `themes:getColorTheme`), forwarded through `MountainIPCInvoke`.
 * - `MUST NOT` throw from a handler: a failed Tauri invoke resolves `undefined`.
 * - Registration is idempotent because `RedirectBus.register` replaces an entry with the same pattern.
 *
 * ## Limits
 *
 * - Unknown `dialog:*` submethods resolve `undefined` (the bus's no-handler fallback).
 * - Unknown `product:*`, `extensionGallery:*` or `extensionsGallery:*` submethods resolve `undefined`: Mountain answers `Method not found` and `InvokeMountain` folds the rejected invoke into `undefined`.
 *
 * Because: the generated SwallowMap routes these families to Wind, but without a RedirectBus handler their calls resolved `undefined`; Mountain owns the matching handlers for configuration/keybinding/notification, the UserInterface dialog methods, the `themes:*` family, the `$statusBar:*`/`$setStatusBarMessage`/`$disposeStatusBarMessage` effect router (`DispatchFrontendCommand`), the `product:*` configuration/system-version family (`Product::ProductRouter`) and the `extensionGallery:*`/`extensionsGallery:*` gallery family (`Extensions::GalleryManifest`).
 */

import { invoke as TauriInvoke } from "@tauri-apps/api/core";

import { RedirectBus } from "./RedirectBus.js";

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

/** Mountain method names for the dialog channel methods the workbench calls. */
const DialogMethods: Readonly<Record<string, string>> = {
	"dialog:showOpenDialog": "UserInterface.ShowOpenDialog",

	"dialog:showSaveDialog": "UserInterface.ShowSaveDialog",

	showOpenDialog: "UserInterface.ShowOpenDialog",

	showSaveDialog: "UserInterface.ShowSaveDialog",
};

/** Status-bar methods mapped onto the `$statusBar:*` effects Mountain actually implements. */
const StatusBarMethods: Readonly<Record<string, string>> = {
	"statusbar:create": "$statusBar:set-entry",

	"statusbar:dispose": "$statusBar:dispose-entry",

	"statusbar:dispose-entry": "$statusBar:dispose-entry",

	"statusbar:dispose-message": "$statusBar:dispose-message",

	"statusbar:set": "$statusBar:set-entry",

	"statusbar:set-entry": "$statusBar:set-entry",

	"statusbar:set-message": "$statusBar:set-message",

	"statusbar:update": "$statusBar:update",
};

/**
 * Forward a status-bar call to `DispatchFrontendCommand`. A single object
 * argument is unwrapped so `$statusBar:set-entry` sees `{ id, text, ... }`
 * (the shape `EntryFromParameters` reads); positional arrays pass through.
 */
const ForwardStatusBar = (
	Method: string,

	Params: unknown[],
): Promise<unknown> => {
	const Target =
		StatusBarMethods[Method] ??
		`$statusBar:${Method.slice("statusbar:".length)}`;

	const Unwrapped =
		Params.length === 1 &&
		Params[0] !== null &&
		typeof Params[0] === "object" &&
		!Array.isArray(Params[0])
			? Params[0]
			: Params;

	return InvokeTauri("DispatchFrontendCommand", {
		Argument: Unwrapped,

		Command: Target,

		argument: Unwrapped,

		command: Target,
	});
};

/** Forward a temporary status-bar message call to Mountain's `StatusBar` effect. */
const ForwardStatusBarMessage = (
	Method: string,

	Params: unknown[],
): Promise<unknown> =>
	InvokeTauri("DispatchFrontendCommand", {
		Argument: Params,

		Command: Method,

		argument: Params,

		command: Method,
	});

/** Map the swallowed `theme:*` / `workbenchTheme:*` families onto Mountain's `themes:*` handlers. */
const ForwardTheme = (Method: string, Params: unknown[]): Promise<unknown> => {
	const Suffix = Method.startsWith("workbenchTheme:")
		? Method.slice("workbenchTheme:".length)
		: Method.slice("theme:".length);

	return InvokeMountain(`themes:${Suffix}`, Params);
};

/** Register the Mountain-forwarding handlers for swallowed workbench families. */
export default function RegisterServiceRedirects(): void {
	for (const Pattern of [
		"configuration:",

		"keybinding:",

		"notification:",

		"product:",

		"extensionGallery:",

		"extensionsGallery:",
	]) {
		RedirectBus.register({
			handle: (Method, Params) => InvokeMountain(Method, Params),

			pattern: Pattern,
		});
	}

	for (const [Pattern, Method] of Object.entries(DialogMethods)) {
		RedirectBus.register({
			handle: (_Method, Params) => InvokeMountain(Method, Params),

			pattern: Pattern,
		});
	}

	// Temporary status-bar messages (`$setStatusBarMessage` /
	// `$disposeStatusBarMessage`) and the `statusbar:*` family are handled by
	// Mountain's `DispatchFrontendCommand` effect router.
	RedirectBus.register({
		handle: (Method, Params) => ForwardStatusBarMessage(Method, Params),

		pattern: "$setStatusBarMessage",
	});

	RedirectBus.register({
		handle: (Method, Params) => ForwardStatusBarMessage(Method, Params),

		pattern: "$disposeStatusBarMessage",
	});

	RedirectBus.register({
		handle: (Method, Params) => ForwardStatusBar(Method, Params),

		pattern: "statusbar:",
	});

	// `theme:*` / `workbenchTheme:*` are legacy spellings of Mountain's real
	// `themes:*` channel family.
	RedirectBus.register({
		handle: (Method, Params) => ForwardTheme(Method, Params),

		pattern: "theme:",
	});

	RedirectBus.register({
		handle: (Method, Params) => ForwardTheme(Method, Params),

		pattern: "workbenchTheme:",
	});
}
