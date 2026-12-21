// The three dynamic imports in `Source/Service` load modules from the compiled
// server tree (`Element/Rest/Target/Microsoft/VSCode/out`), which is generated
// by Rest's build and is not part of Wind's project. Declaring the specifiers
// ambiently keeps TypeScript from pulling the generated `.js` files into this
// composite program (TS6307 / checkJs implicit-any noise) and keeps
// `tsc -p tsconfig.json` green when the server tree is absent (TS2307). The
// consumers assert the imported shapes themselves, so these declarations only
// name the exports.

declare module "*/Rest/Target/Microsoft/VSCode/out/vs/base/common/buffer.js" {
	export const VSBuffer: {
		wrap(Bytes: Uint8Array): unknown;
	};
}

declare module "*/Rest/Target/Microsoft/VSCode/out/vs/base/parts/ipc/common/ipc.net.js" {
	export const Protocol: new (Socket: unknown) => unknown;

	export const Client: new (Protocol: unknown, ID: string) => unknown;
}

declare module "*/Rest/Target/Microsoft/VSCode/out/vs/base/parts/ipc/common/ipc.js" {
	export const IPCClient: new (
		Protocol: unknown,

		Context: unknown,
	) => unknown;
}

declare module "*/Rest/Target/Microsoft/VSCode/out/vs/base/common/uri.js" {
	export class URI {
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
}
