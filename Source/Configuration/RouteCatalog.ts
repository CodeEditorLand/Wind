/**
 * # Wind/Source/Configuration/RouteCatalog.ts: the R1-R43 route catalog (Wind's mapping of every route).
 *
 * @module Configuration/RouteCatalog
 *
 * ## Contract
 *
 * - `RouteCatalog` is the generated projection of `Common::Domain::Route::Routes`
 *   rendered by Maintain Codegen Route; edit the Common owner, never the
 *   generated table. It maps every numbered route id `R1`..`R43` to one
 *   `CatalogEntry`: `ID`, `Title`, `Shape` (the
 *   `Shell`/`Workbench`/`ExtensionHost`/`Transport`/`Compile` dimensions),
 *   optional `Axes` (`Windows`/`Workspace`/`Hosts` single/multi, `Offline`),
 *   `Status` (`wired` | `renderer` | `declared` | `legacy` | `deprecated`) and
 *   `Notes` naming the Mountain/Rest contract.
 * - Every entry is preserved as a mapping (nothing deleted); an entry whose
 *   shape is constrained by a route invariant carries the constraint in
 *   `Notes` (e.g. R17 keeps the invalid TauriIPC server shape and is refused by
 *   `ValidateRoute`).
 * - `ResolveRoute({ LandRoute: "R30" })` resolves the catalog shape through
 *   the single Route manifest; `CatalogEntry` shapes pass `ValidateRoute`.
 * - `MUST` keep ids unique and `R1`..`R43` complete; `Test/RouteFamilies.test.ts`
 *   proves it.
 *
 * ## Limits
 *
 * - Status describes Wind's renderer readiness, not Mountain's route branch:
 *   `renderer` means Wind's renderer selection is implemented and gated while
 *   Mountain's branch for that route is still pending; `wired` means the
 *   route is currently exercised end to end; `declared` means the mapping is
 *   preserved and gated here but the route is not wired.
 */

export * from "./RouteCatalog/Type.js";

export * from "./RouteCatalog/Value.js";
