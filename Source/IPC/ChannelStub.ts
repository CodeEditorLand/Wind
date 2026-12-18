/**
 * @module Wind/IPC/ChannelStub
 * @description
 * The static stub table for channels the workbench calls that have no
 * Mountain handler: one record per channel id, one member per method the
 * workbench invokes on it. Shapes are chosen so callers do not crash on
 * `undefined` (arrays, tuples, objects and settled Promises where the
 * workbench calls `.map`/`.forEach`/`.then`/destructures directly).
 *
 * The rows are authored once in `Common/Configuration/Source/IPC/ChannelStub.rs`
 * (`Maintain Codegen Sync` renders the mirror `ChannelStubMap.ts`); this
 * module hydrates the sentinels (`undefined`, settled Promises) and exports
 * the table. One definition, two readers: `Service/TauriMainProcessService.ts`
 * and Sky's `Polyfill/IPC/Renderer/Shim.ts` (the binary-IPC loopback the
 * compiled workbench actually talks to) both import it.
 */

import { HydrateStub, StubRows } from "./ChannelStubMap.js";

export const StubChannels: Record<
	string,
	Record<string, unknown>
> = HydrateStub(StubRows);
