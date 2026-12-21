// The VS Code `URI` class shape as Wind consumes it.
//
// Mapped by `tsconfig.json` `paths` for the specifier
// `@codeeditorland/rest/Target/Microsoft/VSCode/out/vs/base/common/uri.js`, so
// `tsc` never reads the generated `Rest/Target/.../uri.js` (outside Wind's
// `rootDir` → TS6059/TS6307, and a build-time race while Rest rewrites the
// out tree in parallel). At runtime the bare specifier still resolves to the
// real module through the `@codeeditorland/rest` workspace link.

export declare class URI {
	static parse(Value: string): URI;

	static file(Path: string): URI;

	static from(Change: unknown): URI;

	static revive(Data: unknown): URI;

	static joinPath(...Parts: URI[]): URI;

	readonly scheme: string;

	readonly authority: string;

	readonly path: string;

	readonly query: string;

	readonly fragment: string;

	readonly fsPath: string;

	with(Change: unknown): URI;

	toJSON(): unknown;

	toString(SkipEncoding?: boolean): string;

	[key: string]: any;
}
