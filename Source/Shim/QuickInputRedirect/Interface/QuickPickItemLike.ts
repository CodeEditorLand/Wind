/** Minimal quick-pick item shape accepted from the workbench. */

export default interface Interface {

	label: string;

	description?: unknown;

	detail?: unknown;

	picked?: boolean;

	alwaysShow?: boolean;
}
