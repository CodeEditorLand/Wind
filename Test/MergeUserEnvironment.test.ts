/**
 * # Wind/Test/MergeUserEnvironment.test.ts: host/default user environment overlay gate.
 *
 * @module Test/MergeUserEnvironment
 *
 * ## Contract
 *
 * - `Windows host Path replaces fallback PATH`: overlaying `{ Path: full }`
 *   onto `{ HOME, PATH: reduced }` with `IsWindowsHost=true` yields `HOME` and
 *   `Path` only; the reduced `PATH` entry is removed instead of coexisting with
 *   the host spelling.
 * - `Windows collapses case-variant host entries to one`: a host map that
 *   itself carries both `PATH` and `Path` produces a single key (the later
 *   entry's value under its own spelling).
 * - `POSIX keys stay case-sensitive`: `PATH` and `path` remain distinct entries
 *   and an identical spelling is overwritten.
 * - `MUST NOT mutate either input`.
 * - `CreateProcess normalizes env and shellEnv on Windows`: a win32 process
 *   built from `{ PATH: reduced, Path: full }` exposes only `Path: full` on
 *   both `env` and `shellEnv()`.
 * - `MUST` fail on any violation; no silent skip.
 *
 * ## Limits
 *
 * - Pure helper and `CreateProcess` only; no workbench, terminal or PTY spawn
 *   is exercised here.
 */

import { describe, expect, it } from "vitest";

import MergeUserEnvironment from "../Source/Function/Install/Function/MergeUserEnvironment.js";

import { CreateProcess } from "../Source/Function/Install/Function/CreateProcess.js";

describe("Wind MergeUserEnvironment", () => {
	it("Windows host Path replaces the fallback PATH without leaving both keys", () => {
		const Defaults = {
			HOME: "/home/tester",

			PATH: "C:\\Windows\\System32;C:\\Windows;C:\\Windows\\System32\\Wbem",

			USER: "tester",

			VSCODE_DEV: "true",
		};

		const Host = {
			Path: "C:\\WINDOWS\\System32\\WindowsPowerShell\\v1.0;C:\\Windows\\System32",
		};

		const Merged = MergeUserEnvironment(Defaults, Host, true);

		expect(Merged).toEqual({
			HOME: "/home/tester",

			Path: Host.Path,

			USER: "tester",

			VSCODE_DEV: "true",
		});

		expect(Merged.PATH).toBeUndefined();

		expect(
			Object.keys(Merged).filter(
				(Key) => Key.toLowerCase() === "path",
			),
		).toEqual(["Path"]);
	});

	it("Windows collapses case-variant host entries to one key", () => {
		const Merged = MergeUserEnvironment(
			{ PATH: "fallback" },
			{ PATH: "reduced", Path: "full" },
			true,
		);

		expect(Merged).toEqual({ Path: "full" });

		expect(Object.keys(Merged)).toHaveLength(1);
	});

	it("POSIX keys stay case-sensitive and identical spellings overwrite", () => {
		const Merged = MergeUserEnvironment(
			{ HOME: "/home/tester", PATH: "/usr/bin:/bin" },
			{ PATH: "/opt/bin:/usr/bin:/bin", path: "/distinct" },
			false,
		);

		expect(Merged).toEqual({
			HOME: "/home/tester",

			PATH: "/opt/bin:/usr/bin:/bin",

			path: "/distinct",
		});
	});

	it("does not mutate the defaults or host maps", () => {
		const Defaults = { HOME: "/home/tester", PATH: "fallback" };

		const Host = { Path: "full" };

		MergeUserEnvironment(Defaults, Host, true);

		expect(Defaults).toEqual({ HOME: "/home/tester", PATH: "fallback" });

		expect(Host).toEqual({ Path: "full" });
	});

	it("CreateProcess normalizes env and shellEnv on Windows", async () => {
		const Full = "C:\\WINDOWS\\System32\\WindowsPowerShell\\v1.0;C:\\Windows\\System32";

		const Process = CreateProcess({
			platform: "win32",

			userEnv: {
				PATH: "C:\\Windows\\System32;C:\\Windows;C:\\Windows\\System32\\Wbem",

				Path: Full,

				TERM_PROGRAM: "vscode",
			},
		});

		expect(Process.env).toEqual({ Path: Full, TERM_PROGRAM: "vscode" });

		expect(Process.env.PATH).toBeUndefined();

		await expect(Process.shellEnv()).resolves.toEqual({
			Path: Full,

			TERM_PROGRAM: "vscode",
		});
	});
});
