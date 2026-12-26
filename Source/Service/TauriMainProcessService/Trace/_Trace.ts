// Inline trace - performance.mark() collected by the build's trace bridge.

export default (Tag: string, Message: string): void => {

	try {
		performance.mark(`land:${Tag}:${Message}`);
	} catch {}
};
