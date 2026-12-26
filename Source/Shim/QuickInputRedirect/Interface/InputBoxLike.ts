/** Minimal input-box widget shape used by this redirect. */

export default interface Interface {

	placeholder?: string;

	prompt?: string;

	value?: string;

	password?: boolean;

	title?: string;

	step?: number;

	totalSteps?: number;

	ignoreFocusOut?: boolean;

	dispose: () => void;

	onDidAccept: (Callback: () => void) => void;

	onDidHide: (Callback: () => void) => void;

	show: () => void;
}
