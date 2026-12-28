export default (Data: unknown): Uint8Array | null => {

	if (Data instanceof ArrayBuffer) return new Uint8Array(Data);

	if (Data instanceof Uint8Array) return Data;

	if (ArrayBuffer.isView(Data)) {
		return new Uint8Array(Data.buffer, Data.byteOffset, Data.byteLength);
	}

	return null;
};
