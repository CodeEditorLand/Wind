/**
 * Whether `RoutePrefix` names a Mountain-owned native capability that the Node tier must never serve.
 *
 * ## Contract
 *
 * - `IsMountainOwnedRoute(RoutePrefix) -> boolean` is `true` for the exact prefixes `nativeHost`, `window`, `nativeDialog` and `dialog`.
 * - These families are implemented by Mountain's Rust/Tauri side and touch the native window, OS dialogs, clipboard, environment paths and zoom. Cocoon is a headless Node process and answers `null` for them, so they are pinned to Mountain regardless of `TierIPC`, `TierNativeHost` or any other `Tier<Capability>` override.
 * - Application channels (`file`, `search`, `terminal`, `tasks`, `auth`, `model`, `git`, `storage`, `output`, `tree`, ...) are deliberately absent and keep their configured tier.
 *
 * ## Limits
 *
 * - Exact prefix match only; channel aliases (`localFileSystem` -> `file`) are resolved by `ResolveRoute` before tier resolution.
 * - Wind can only choose the Mountain dispatch path; Mountain's own tier gate for `nativeHost:*` still reads `TierNativeHost`, which the NodeFirst overlay sets to `Mountain`.
 */

const MountainOwnedRoutes: ReadonlySet<string> = new Set([
	"nativeHost",

	"window",

	"nativeDialog",

	"dialog",
]);

export default (RoutePrefix: string | null): boolean =>
	RoutePrefix !== null && MountainOwnedRoutes.has(RoutePrefix);
