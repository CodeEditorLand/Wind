/** Walk every field of a message, enforcing the wire types this codec supports. */

import DecodeVarint from "../Varint/DecodeVarint.js";

import type FieldVisitor from "./FieldVisitor.js";

export default (Bytes: Uint8Array, Visitor: FieldVisitor): void => {

	let Position = 0;

	while (Position < Bytes.length) {
		const [Tag, Next] = DecodeVarint(Bytes, Position);

		Position = Next;

		const Field = Number(Tag >> 3n);

		const Wire = Number(Tag & 7n);

		if (Wire === 0) {
			const [Value, After] = DecodeVarint(Bytes, Position);

			Position = After;

			Visitor.Varint(Field, Value);

			continue;
		}

		if (Wire !== 2) {
			throw new Error(`Codec:Decode:wire:${Wire}`);
		}

		const [Length, After] = DecodeVarint(Bytes, Position);

		Position = After;

		const End = Position + Number(Length);

		if (End > Bytes.length) {
			throw new Error("Codec:Decode:truncated_field");
		}

		const Value = Bytes.subarray(Position, End);

		Position = End;

		Visitor.Bytes(Field, Value);
	}
};
