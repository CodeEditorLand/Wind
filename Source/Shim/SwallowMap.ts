/**
 * # Wind/Source/Shim/SwallowMap.ts: pattern-matching decision engine for intercepted IPC methods.
 *
 * @module Wind/Shim/SwallowMap
 *
 * ## Contract
 *
 * - `SwallowMap.decide(method)` returns the action and redirect target of the first matching rule in insertion order, or `{ action: "PASSTHROUGH", redirectTo: "None" }` when none match.
 * - `SwallowMap.load(rules)` replaces the ruleset; `loadDefaults()` loads the generated provider rules followed by the documented hand supplement (`SupplementRules`) for the built-in status bar, SCM, search, terminal, output, file system, notification, dialog, quick input, keybinding, theme, configuration, telemetry, gallery and product rules.
 * - `shouldSwallow` is true for `SWALLOW` and `DISCARD`; `redirectTarget` returns the rule's target for `SWALLOW` and `MIXED` and `"None"` otherwise.
 * - A pattern starting with `^` or containing `.*` is compiled as a `RegExp`; any other pattern is a prefix match.
 *
 * ## Limits
 *
 * - `decide` passes an empty `params` array to `rule.condition`, so conditions that inspect parameters never see them.
 * - An invalid regular expression skips that rule silently.
 */

import { Rules as GeneratedRules } from "../Generated/SwallowRules.js";
import Channel from "../IPC/Channel.js";
import type { SwallowAction, SwallowDecision, SwallowRule } from "./Type.js";

/**
 * Rules the generator cannot yet emit.
 *
 * `Generated/SwallowRules.ts` is the single owner of the `Store::Provider`
 * projection rendered by Maintain Codegen SwallowRules
 * (`Store::Provider::Swallow_Rules`). Its provider defaults seed only three
 * active surfaces (`MountainIPCInvoke`, `statusbar:set`, `telemetry:*`) and
 * emit one literal `Channel` pattern per row, so the built-in channel and
 * command families below have no provider row to project from.
 *
 * Generator gap: to fold these rows into the generated table, Maintain needs
 * Provider rows (or a dedicated rule registry in Common/Rust) for every
 * built-in family with its action and redirect owner, prefix/regex pattern
 * emission, and glob semantics for rows such as `telemetry:*` (this module
 * treats `*` literally unless the pattern starts with `^` or contains `.*`).
 * Until then this supplement stays after the generated rows so first-match
 * order is unchanged.
 */
const SupplementRules: readonly SwallowRule[] = [
	// ── Status Bar ──
	{
		action: "SWALLOW",

		pattern: "statusbar:",

		redirectTo: "Wind",
	},

	{
		action: "SWALLOW",

		pattern: "$setStatusBarMessage",

		redirectTo: "Wind",
	},

	{
		action: "SWALLOW",

		pattern: "$disposeStatusBarMessage",

		redirectTo: "Wind",
	},

	// ── SCM / Source Control ──
	{
		action: "SWALLOW",

		pattern: "scm:",

		redirectTo: "Cocoon",
	},

	{
		action: "SWALLOW",

		pattern: "$scm:",

		redirectTo: "Cocoon",
	},

	// ── Search ──
	{
		action: "SWALLOW",

		pattern: "search:",

		redirectTo: "Mountain",
	},

	{
		action: "SWALLOW",

		pattern: "workspace:find",

		redirectTo: "Mountain",
	},

	// ── Terminal ──
	{
		action: "SWALLOW",

		pattern: "terminal:",

		redirectTo: "Mountain",
	},

	// ── Output ──
	{
		action: "SWALLOW",

		pattern: "output:",

		redirectTo: "Mountain",
	},

	{
		action: "SWALLOW",

		pattern: "sky:output",

		redirectTo: "Mountain",
	},

	// ── File System ──
	{
		action: "SWALLOW",

		pattern: Channel.FileRead,

		redirectTo: "Mountain",
	},

	{
		action: "SWALLOW",

		pattern: Channel.FileWrite,

		redirectTo: "Mountain",
	},

	{
		action: "SWALLOW",

		pattern: Channel.FileStat,

		redirectTo: "Mountain",
	},

	{
		action: "SWALLOW",

		pattern: Channel.FileDelete,

		redirectTo: "Mountain",
	},

	{
		action: "SWALLOW",

		pattern: Channel.FileMkdir,

		redirectTo: "Mountain",
	},

	{
		action: "SWALLOW",

		pattern: Channel.FileReaddir,

		redirectTo: "Mountain",
	},

	// ── Notifications ──
	{
		action: "SWALLOW",

		pattern: "notification:",

		redirectTo: "Wind",
	},

	// ── Dialogs ──
	{
		action: "SWALLOW",

		pattern: "dialog:",

		redirectTo: "Mountain",
	},

	{
		action: "SWALLOW",

		pattern: "showOpenDialog",

		redirectTo: "Mountain",
	},

	{
		action: "SWALLOW",

		pattern: "showSaveDialog",

		redirectTo: "Mountain",
	},

	// ── Quick Input / Quick Pick ──
	{
		action: "SWALLOW",

		pattern: "quickInput:",

		redirectTo: "Wind",
	},

	{
		action: "SWALLOW",

		pattern: "quickpick:",

		redirectTo: "Wind",
	},

	// ── Keybindings ──
	{
		action: "SWALLOW",

		pattern: "keybinding:",

		redirectTo: "Wind",
	},

	// ── Themes ──
	{
		action: "SWALLOW",

		pattern: "theme:",

		redirectTo: "Wind",
	},

	{
		action: "SWALLOW",

		pattern: "workbenchTheme:",

		redirectTo: "Wind",
	},

	// ── Configuration ──
	{
		action: "SWALLOW",

		pattern: "configuration:",

		redirectTo: "Wind",
	},

	// ── Telemetry (Microsoft) ──
	{
		action: "DISCARD",

		pattern: "telemetry:",

		redirectTo: "None",
	},

	// ── Extension Gallery ──
	{
		action: "SWALLOW",

		pattern: "extensionsGallery:",

		redirectTo: "Wind",
	},

	{
		action: "SWALLOW",

		pattern: "extensionGallery:",

		redirectTo: "Wind",
	},

	// ── Product Identity ──
	{
		action: "SWALLOW",

		pattern: "product:",

		redirectTo: "Mountain",
	},
];

class SwallowMap {
	private static rules: SwallowRule[] = [];

	/**
	 * Load/replace the entire ruleset.
	 * @param rules - Ordered array of swallow rules (first match wins)
	 */
	static load(rules: SwallowRule[]): void {
		this.rules = [...rules];
	}

	/**
	 * Decide what to do with a given method.
	 * @param method - IPC method name (e.g., "statusbar:set")
	 */
	static decide(method: string): SwallowDecision {
		for (let i = 0; i < this.rules.length; i++) {
			const rule = this.rules[i];

			if (!rule) continue;

			// Match: prefix check or regex
			let matches = false;

			try {
				if (
					rule.pattern.startsWith("^") ||
					rule.pattern.includes(".*")
				) {
					matches = new RegExp(rule.pattern).test(method);
				} else {
					matches = method.startsWith(rule.pattern);
				}
			} catch {
				// Invalid regex - skip this rule
				continue;
			}

			if (matches) {
				// Check optional runtime condition
				if (rule.condition && !rule.condition(method, [])) {
					continue; // condition failed - try next rule
				}

				return {
					action: rule.action,

					redirectTo: rule.redirectTo,
				};
			}
		}

		// Default: pass through - let VS Code handle it
		return { action: "PASSTHROUGH", redirectTo: "None" };
	}

	/**
	 * Quick check: should this method be swallowed (or discarded)?
	 */
	static shouldSwallow(method: string): boolean {
		const decision = this.decide(method);

		return decision.action === "SWALLOW" || decision.action === "DISCARD";
	}

	/**
	 * Quick check: should this method pass through to VS Code?
	 */
	static shouldPassthrough(method: string): boolean {
		return this.decide(method).action === "PASSTHROUGH";
	}

	/**
	 * Get the redirect target for a method, or "None" if not swallowed.
	 */
	static redirectTarget(method: string): string {
		const decision = this.decide(method);

		if (decision.action === "SWALLOW" || decision.action === "MIXED") {
			return decision.redirectTo;
		}

		return "None";
	}

	/**
	 * Check if a specific action is the decision for a method.
	 */
	static is(method: string, action: SwallowAction): boolean {
		return this.decide(method).action === action;
	}

	/**
	 * Load the built-in default rules.
	 *
	 * Rules are ordered from most-specific to least-specific.
	 * The final catch-all PASSTHROUGH is implicit (default return).
	 */
	static loadDefaults(): void {
		// The generated module declares its own narrower `SwallowAction`
		// (no `MIXED`), so its rows are cast to this module's rule type.
		this.load([...(GeneratedRules as SwallowRule[]), ...SupplementRules]);
	}

	/**
	 * Dump all current rules (for debugging).
	 */
	static dumpRules(): SwallowRule[] {
		return [...this.rules];
	}
}

export { SwallowMap };
