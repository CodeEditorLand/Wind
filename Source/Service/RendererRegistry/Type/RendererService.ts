/** One renderer `IMainProcessService` implementation owned by a scope. */

import type { GrpcChannelClient } from "../../GrpcChannelClient.js";

import { TauriMainProcessService } from "../../TauriMainProcessService.js";

type Type = TauriMainProcessService | GrpcChannelClient;

export type { Type as default };
