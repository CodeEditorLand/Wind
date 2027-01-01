/** Options accepted by `quickInput:showInputBox` (camelCase and PascalCase). */

export default interface Interface {
	Prompt?: string;

	prompt?: string;

	PlaceHolder?: string;

	placeHolder?: string;

	placeholder?: string;

	Value?: string;

	value?: string;

	Password?: boolean;

	password?: boolean;

	/** `InputBox::DTOInputBoxRowType` serializes the flag as `isPassword`. */
	isPassword?: boolean;

	/** Selection range of the prefilled value (`[start, end]`). */
	valueSelection?: [number, number];

	ValueSelection?: [number, number];

	Title?: string;

	title?: string;

	Step?: number;

	step?: number;

	TotalSteps?: number;

	totalSteps?: number;

	IgnoreFocusOut?: boolean;

	ignoreFocusOut?: boolean;
}
