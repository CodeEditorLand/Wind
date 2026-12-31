/** One renderer `IMainProcessService` implementation owned by a scope. */

import type { gRPCChannelClient } from "../../gRPCChannelClient.js";

import { TauriMainProcessService } from "../../TauriMainProcessService.js";

type TypeRendererService = TauriMainProcessService | gRPCChannelClient;

export type { TypeRendererService as default };
