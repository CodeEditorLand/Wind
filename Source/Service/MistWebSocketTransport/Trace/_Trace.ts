/** Record a performance mark, ignoring hosts without `performance`. */

export default (Tag: string, Message: string): void => {

	try {
		performance.mark(`land:${Tag}:${Message}`);
	} catch {}
};
