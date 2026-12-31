/** Factory creating one renderer service for a scope key. */

import type RendererScope from "./RendererScope.js";

import type RendererService from "./RendererService.js";

type TypeRendererFactory = (
	Key: string,

	Kind: RendererScope,

	ID: number | string,
) => RendererService;

export type { TypeRendererFactory as default };
