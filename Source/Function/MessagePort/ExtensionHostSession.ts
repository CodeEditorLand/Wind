/**
 * # Wind/Source/Function/MessagePort/ExtensionHostSession.ts: one session fence for extension-host port and watch state
 *
 * @module Function/MessagePort/ExtensionHostSession
 *
 * ## Contract
 *
 * - `ExtensionHostSessions` is the one `CreateSessionScope<number, ExtensionHostSession>` for the active extension-host session: the port relay state (`Port`) and the watch-handle registrations (`WatchRegistrations`) share one generation fence and reset together.
 * - `EnsureExtensionHostSession()` returns the current session state, creating an empty one at the current generation when none exists (before the first port acquire or after a reset).
 * - `ResetExtensionHostSession()` clears the scope (dropping port and watch state and advancing the generation) in one operation; `AcquireExtensionHostPort` calls it on every new port and then inserts the fresh session at the new generation.
 * - `CurrentExtensionHostSessionKey` is the single-slot key (`0`).
 *
 * ## Limits
 *
 * - In-memory only; a session state is discarded on reset and never persisted.
 */

import { CreateSessionScope } from "@codeeditorland/common/Target/Function/SessionScope.js";

import { CreateContainer } from "@codeeditorland/common/Target/Function/Container.js";

import type {
	Container,
	Kind,
	NoFacets,
} from "@codeeditorland/common/Target/Function/Container.js";

import type { WatchRegistration } from "../../FileSystem/Implementation/WatchRegistry.js";

/** Typed body of one queued renderer RPC frame Container row. */
export interface ForwardFrameBody {
	readonly Data: Uint8Array;

	readonly ResponseChannel: string;
}

export interface ForwardFrameKind extends Kind {
	readonly Body: ForwardFrameBody;

	readonly Name: "ForwardFrame";

	readonly Facets: NoFacets;
}

/** One renderer RPC frame queued for forwarding to Cocoon. */
export type ForwardFrame = Container<ForwardFrameKind>;

/** Build one queued renderer RPC frame Container row. */
export const CreateForwardFrame = (Body: ForwardFrameBody): ForwardFrame =>
	CreateContainer<ForwardFrameKind>(
		`ForwardFrame:${Body.ResponseChannel}:${Body.Data.byteLength}`,

		Body,
	);

/** State owned by one extension-host port acquire; discarded when a new port replaces it. */
export type PortSession = {
	/** Renderer port currently relayed for this session. */
	ActivePort: MessagePort | undefined;

	/** Whether the renderer's init-data frame completed the local handshake. */
	HandshakeComplete: boolean;

	/** Early `cocoon:extensionHostReply` frames held until `Initialized` is posted. */
	QueuedReplies: Uint8Array[];

	/** Renderer requests/notifications and cancels: ext-host state and activation depend on these. */
	PriorityForwards: ForwardFrame[];

	/** Renderer replies (7-12) and any unrecognized frame, in arrival order. */
	PendingForwards: ForwardFrame[];

	/** Consecutive request frames sent since the last normal reply frame. */
	PriorityBurst: number;

	/** Whether one `MountainIPCInvoke` forward is in flight for this session. */
	ForwardBusy: boolean;
};

/** State owned by one extension-host session: the port relay and watch registrations share one fence. */
export type ExtensionHostSession = {
	/** Active extension-host port relay state, absent until the first port acquire. */
	Port: PortSession | undefined;

	/** Watch handle metadata recorded for this session. */
	WatchRegistrations: Map<string, WatchRegistration>;
};

/** Key of the single live extension-host session in `ExtensionHostSessions`. */
export const CurrentExtensionHostSessionKey = 0;

/** The one session scope shared by the extension-host port relay and the watch registry. */
export const ExtensionHostSessions = CreateSessionScope<
	number,
	ExtensionHostSession
>();

/** Returns the current session, creating an empty one at the current generation when absent. */
export const EnsureExtensionHostSession = (): ExtensionHostSession => {
	const Existing = ExtensionHostSessions.Get(CurrentExtensionHostSessionKey);

	if (Existing !== undefined) return Existing;

	const Created: ExtensionHostSession = {
		Port: undefined,

		WatchRegistrations: new Map(),
	};

	ExtensionHostSessions.InsertAtGeneration(
		ExtensionHostSessions.Generation(),

		CurrentExtensionHostSessionKey,

		Created,
	);

	return Created;
};

/** Clears the extension-host session (port relay + watch registrations) and advances the generation. */
export const ResetExtensionHostSession = (): void => {
	ExtensionHostSessions.Clear();
};
