/**
 * Mint the next correlation id: monotonic within the document, salted per
 * document. The shared owner is
 * `Common/TypeScript/Function/Identity.ts` (`CreateCorrelationIDMint`); this
 * file only binds Wind's `wind` prefix.
 */

import { CreateCorrelationIDMint } from "@codeeditorland/common/Target/Function/Identity.js";

const NextCorrelationID = CreateCorrelationIDMint("wind");

export default NextCorrelationID;
