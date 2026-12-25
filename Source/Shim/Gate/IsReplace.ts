/** Service replacement active */

import Level from "./Level.js";

const Value: boolean =
	Level === "Replace" || Level === "Own" || Level === "Preempt";

export default Value;
