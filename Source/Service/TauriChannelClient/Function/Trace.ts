export default (Tag: string, Message: string): void => {

	try {
		performance.mark(`land:${Tag}:${Message}`);
	} catch {}
};
