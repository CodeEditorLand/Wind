/**
 * # Wind/Source/Shim/SwallowMap.ts: pattern-matching decision engine for intercepted IPC methods.
 *
 * @module Wind/Shim/SwallowMap
 *
 * ## Contract
 *
 * - `SwallowMap.decide(method, params?)` returns the action and redirect target of the first matching rule in insertion order, or `{ action: "PASSTHROUGH", redirectTo: "None" }` when none match; a rule's optional `condition` receives `method` and `params` (default `[]`).
 * - `SwallowMap.load(rules)` replaces the ruleset; `loadDefaults()` loads the generated canonical `SurfaceDescriptor` `SwallowPolicy` Notice rows of `Transport/Generated/SurfaceDescriptor.ts` (`Shape = Swallow`, `Member` = pattern, `Guard` = `SWALLOW:<Owner>` / `DISCARD:<Owner>`), which cover the built-in status bar, SCM, search, terminal, output, file system, notification, dialog, quick input, keybinding, theme, configuration, telemetry, gallery and product families.
 * - `shouldSwallow` is true for `SWALLOW` and `DISCARD`; `redirectTarget` returns the rule's target for `SWALLOW` and `MIXED` and `"None"` otherwise.
 * - A pattern starting with `^` or containing `.*` is compiled as a `RegExp`; any other pattern is a prefix match.
 *
 * ## Limits
 *
 * - A throwing `condition` propagates out of `decide`; conditions are trusted. The generated ruleset carries no conditions, so parameter-aware conditions only apply to rules loaded through `load`.
 * - An invalid regular expression skips that rule silently.
 * - `loadDefaults()` trusts the generated SurfaceDescriptor Notice rows to carry every built-in family; a missing provider row means that family passes through.
 */

import { SurfaceDescriptorRows } from "../Transport/Generated/SurfaceDescriptor.js";

import type { SwallowAction, SwallowDecision, SwallowRule } from "./Type.js";

/** The generated policy rows as the rule shape this engine evaluates. */
const GeneratedRules = (): SwallowRule[] => {
	const Rules: SwallowRule[] = [];

	for (const Row of SurfaceDescriptorRows) {
		if (Row.Body.Family !== "SwallowPolicy") continue;

		if (Row.Body.Shape !== "Swallow") continue;

		if (Row.Body.Guard === "PASSTHROUGH") continue;

		const [Action, Redirect] = Row.Body.Guard.split(":");

		if (Action === "SWALLOW") {
			Rules.push({
				action: "SWALLOW",
				pattern: Row.Body.Member,
				redirectTo: Redirect as SwallowRule["redirectTo"],
			});
		} else if (Action === "DISCARD") {
			Rules.push({
				action: "DISCARD",
				pattern: Row.Body.Member,
				redirectTo: "None",
			});
		}
	}

	return Rules;
};

export default class Class {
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
	 * @param params - Parameters array passed to a rule's condition
	 */
	static decide(method: string, params: unknown[] = []): SwallowDecision {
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
				if (rule.condition && !rule.condition(method, params)) {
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
	static shouldSwallow(method: string, params: unknown[] = []): boolean {
		const decision = this.decide(method, params);

		return decision.action === "SWALLOW" || decision.action === "DISCARD";
	}

	/**
	 * Quick check: should this method pass through to VS Code?
	 */
	static shouldPassthrough(method: string, params: unknown[] = []): boolean {
		return this.decide(method, params).action === "PASSTHROUGH";
	}

	/**
	 * Get the redirect target for a method, or "None" if not swallowed.
	 */
	static redirectTarget(method: string, params: unknown[] = []): string {
		const decision = this.decide(method, params);

		if (decision.action === "SWALLOW" || decision.action === "MIXED") {
			return decision.redirectTo;
		}

		return "None";
	}

	/**
	 * Check if a specific action is the decision for a method.
	 */
	static is(
		method: string,

		action: SwallowAction,

		params: unknown[] = [],
	): boolean {
		return this.decide(method, params).action === action;
	}

	/**
	 * Load the built-in default rules.
	 *
	 * Rules are ordered from most-specific to least-specific.
	 * The final catch-all PASSTHROUGH is implicit (default return).
	 */
	static loadDefaults(): void {
		this.load(GeneratedRules());
	}

	/**
	 * Dump all current rules (for debugging).
	 */
	static dumpRules(): SwallowRule[] {
		return [...this.rules];
	}
}
