/** One renderer `IMainProcessService` implementation owned by a scope. */

import type { gRPCChannelClient } from "../../gRPCChannelClient.js";

import { TauriMainProcessService } from "../../TauriMainProcessService.js";

type Type = TauriMainProcessService | gRPCChannelClient;

export type { Type as default };
