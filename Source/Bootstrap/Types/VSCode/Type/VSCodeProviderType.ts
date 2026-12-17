/**
 * @module Bootstrap/Types/VSCode/Type/VSCodeProviderType
 * @description
 * Provider types for VSCode (resource providers, external URI resolvers, etc.).
 * @category Type
 */

import type { UriComponents } from "./VSCodeUtilityType.js";

/**
 * Resource URI provider interface
 */
export interface IResourceURIProvider {

	(uri: UriComponents): UriComponents;
}

/**
 * External URI resolver interface
 */
export interface IExternalURIResolver {

	(uri: UriComponents): Promise<UriComponents>;
}

/**
 * Remote resource provider interface
 */
export interface IRemoteResourceProvider {

	provideResource(uri: UriComponents): Promise<Uint8Array>;
}
