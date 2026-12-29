/**
 * # Wind/Source/Registry/Tiles.ts: Wind bridge tile rows and registry.
 *
 * @module Registry/Tiles
 *
 * ## Contract
 *
 * - `Kind`: `"Native" | "Relay" | "Discard" | "Upstream"` (product intent;
 *   this table is Wind's authored bridge-tile table; generated surface and
 *   protocol rows are Maintain Codegen-owned `ProductTile`/`Override` rows).
 * - `Tile`: `{ ID, Surface, Method, Kind, Path, Evidence }`; `ID` is
 *   `WindBridge/<Module>/<Method>`, `Surface` is `WindBridge/<Module>`,
 *   `Path` is the Wind `Source/**` file that owns the surface, and `Evidence`
 *   is a non-empty witness (export symbol or documented contract).
 * - `WindTiles`: every Wind bridge surface, one row per surface, no
 *   duplicates: `Native` surfaces Wind synthesizes (preload globals, route
 *   table, tiers, stubs, correlation, shim, leak tracker, workbench
 *   integration, file-system provider, install pipeline), `Relay` surfaces
 *   Wind forwards to Mountain/Cocoon/Mist (`channel.call`, `channel.listen`,
 *   channel events, Mist WebSocket), `Discard` surfaces that are intentional
 *   no-ops (`registerChannel`), and `Upstream` surfaces that only carry VS
 *   Code-shaped types.
 * - Registry API (borrowed from the Mountain tile convention and Cocoon
 *   `Protocol/Tiles.ts`): `Known(Surface, Method) -> boolean`, `Handle(Surface,
 *   Method) -> Tile | undefined`, `Evidence_Of(Tile) -> string`,
 *   `Evidence_Errors() -> string[]` (rows with empty evidence) and
 *   `Path_Errors() -> string[]` (malformed/duplicate IDs or empty `Path`);
 *   both error lists are empty for a valid table.
 * - `MUST` keep `ID` unique and every `Path` an existing `Source/**` file;
 *   `Test/Tiles.test.ts` proves it.
 *
 * ## Limits
 *
 * - Does not enumerate the 592 generated shared surface rows; those are owned
 *   by Wind's route catalog (`Source/Configuration/RouteCatalog.ts` through
 *   `Source/Configuration/Route.ts`) and gated by `Test/RouteFamilies.test.ts`.
 * - `Kind` is product intent, not a generated classification; generated
 *   `ProductTile`/`Override` rows are owned by Maintain Codegen Surface and
 *   Protocol, not by Wind's bridge tile table.
 */

export * from "./Tiles/Type.js";

export * from "./Tiles/Value.js";

export * from "./Tiles/Function.js";
