/** Whether a `Surface` + `Method` pair has a Wind tile row. */

import ByKey from "../Value/ByKey.js";

export default (Surface: string, Method: string): boolean => {

	return ByKey.has(`${Surface}/${Method}`);
};
