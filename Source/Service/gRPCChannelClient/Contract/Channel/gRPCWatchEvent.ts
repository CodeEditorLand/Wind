/** One watched event delivered by `Watch`. */

export default interface Interface {

	readonly Method: string;

	readonly Payload: unknown;

	readonly ChannelID: number;
}
