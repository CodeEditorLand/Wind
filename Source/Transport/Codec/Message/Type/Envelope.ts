/**
 * One `Vine.Envelope`: the active arm's already-encoded nested message bytes
 * and the per-connection `ChannelID` (0 when the sender has none).
 */

export default interface Interface {

	readonly Notification?: Uint8Array;

	readonly Request?: Uint8Array;

	readonly Response?: Uint8Array;

	readonly Cancel?: Uint8Array;

	readonly ChannelID: number;
}
