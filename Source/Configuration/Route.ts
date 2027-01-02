/**
 * # Wind/Source/Configuration/Route.ts: Wind's single reader of the Route/Variant manifest.
 *
 * @module Configuration/Route
 *
 * ## Contract
 *
 * - `Route` is the one record Wind consumes: `Name`, `Variant`, `Shell`,
 *   `Workbench`, `ExtensionHost`, `Transport`, `Compile`, `ProductFlavor`,
 *   `Flavor`, `Tiers` and `Digest`. Shell is `Tauri|Browser|Node|Electron`,
 *   Workbench is `Server|Static|Bundled|Sky|RemoteWeb`, ExtensionHost is
 *   `ServerNode|CocoonNode|GroveWASM|WebWorker|None`, Transport is
 *   `ServerWS|TauriIPC|TauriChannel|TauriEvents|VinegRPC|VinegRPCWeb|WebSocketDirect|ElectronIPC|None`,
 *   Compile is a list of `Server|Static|ExtensionHost|IPC`.
 * - `ResolveRoute(Env?)` reads the flat manifest fields `LandRoute`, `LandShell`,
 *   `LandWorkbench`, `LandExtensionHost`, `LandTransport`, `LandCompile`,
 *   `LandVariant`, `LandProfile`, `LandFlavor` when present; otherwise it maps
 *   the legacy build environment (`Variant`, `TierExtensionHost`,
 *   `ProductFlavor`, `Tier*`) through `ShellVariants`, `Profiles` and `Overlays`.
 *   `Profiles`, `ProfileRoutes`, `RoutePresets`, `Overlays` and `ShellVariants`
 *   are generated projections owned by `Common::Domain::Route` and
 *   `Common::Domain::RouteShell` (Maintain Codegen Route): canonical
 *   `Container<RouteRowKind>` rows (NoticeID + Body + typed slots) mapped by
 *   flat wire-key codec maps whose consumers read `Row.Body`. Wind authors no
 *   route table. Every existing profile, overlay and Sky shell variant is
 *   preserved as a mapping; none is deleted.
 * - `Tiers` comes from the generated `Utility/Tier.ts` defaults merged with any
 *   `Tier*` keys in `Env`; `TierOf(Route, Name)` returns one tier value. No
 *   Wind module reads `Tier*` from the environment directly. The
 *   `ExtensionHost` tier follows the resolved route when not set explicitly:
 *   `Disabled` for `ExtensionHost=None`, `Process` otherwise.
 * - `ProfileRoutes` maps every build profile row to its `Body.RouteID` resolved
 *   from `Common::Domain::Route::Routes::Representative_Of` for the profile's
 *   preset; `ResolveRoute` uses it for `Name` when a profile is selected
 *   without `LandRoute`.
 * - `ValidateRoute(Route)` returns errors naming the offending field:
 *   `Workbench=Server` needs `ExtensionHost=ServerNode`, `Transport=ServerWS`
 *   and `Compile` including `Server`; `Transport=ServerWS` needs
 *   `Workbench=Server|RemoteWeb`; `Transport=TauriIPC|TauriChannel|TauriEvents`
 *   needs `Shell=Tauri`; `Shell=Electron` needs `Transport=ElectronIPC`;
 *   `Shell!=Tauri` forbids `TauriIPC|TauriChannel|TauriEvents`; `Transport=VinegRPC`
 *   needs `Shell=Tauri` and `Workbench=Static|Bundled|Sky|Embedded`;
 *   `Transport=VinegRPCWeb` needs `Shell=Tauri|Browser` and
 *   `Workbench=Static|Bundled|Sky|Embedded`; `ExtensionHost=None` forbids
 *   `Compile` including `ExtensionHost` on those windowed workbenches (a
 *   headless `Workbench=None` route may still compile the extension-host
 *   bundle, matching Mountain's route validator). `ResolveRoute` throws
 *   `Route.Refused: ...` on any violation.
 * - `SelectTransport(Route)` returns `{ Renderer, LegacyEvents }`: `TauriEvents`
 *   selects the legacy `sky://` bridge (`LegacyEvents: true`); `TauriIPC` and
 *   `TauriChannel` select the channel renderer (`TauriChannel`) with
 *   `LegacyEvents` true only for the legacy `Sky` workbench and false for the
 *   vanilla workbench routes (`Static`/`Bundled`), retiring the legacy bridge
 *   there; `VinegRPC` selects `VinegRPC` and `VinegRPCWeb` selects
 *   `VinegRPCWeb`, both with `MainProcessService: "gRPCChannelClient"` and
 *   `Bridge: "gRPCChannelClient"` (the RendererService gRPC client);
 *   `ServerWS` selects `ServerWS`; `ElectronIPC` selects `ElectronIPC`;
 *   `None` selects `None`.
 * - `ShimLevelOf(Route)` resolves `TierShim` once: the build-time
 *   `__LandTier_Shim__` define when present, else `TierShim` from the resolved
 *   tiers/environment, else `"None"`.
 * - `MUST` keep `ResolveRoute` deterministic: the same `Env` yields the same
 *   record and `Digest`.
 *
 * ## Limits
 *
 * - Does not validate invariants at build time (Maintain owns the build gate);
 *   `ResolveRoute`/`ValidateRoute` are Wind's runtime consumption guard.
 * - Does not resolve `.env.Land*` files: the build resolver hands Wind the
 *   already-resolved environment; `Overlays` records each overlay's tier and
 *   `ProductFlavor` delta for mapping and tests.
 * - `Transport=None` means Wind's renderer bridge is not in the path (browser
 *   polyfill, pure Node server, static page).
 */

export * from "./Route/Dimension.js";

export * from "./Route/Contract.js";

export * from "./Route/Plan.js";

export * from "./Route/Resolve.js";

export * from "./Route/Validate.js";

export * from "./Route/Query.js";

export * from "./Route/Value.js";
