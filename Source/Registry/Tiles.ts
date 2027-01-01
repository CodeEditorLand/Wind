/**
 * # Wind/Source/Registry/Tiles.ts: Wind bridge tile rows and registry.
 *
 * @module Registry/Tiles
 *
 * ## Contract
 *
 * - `Kind`: `"Native" | "Relay" | "Discard" | "Upstream"` (product intent;
 *   `WindTiles` is the Maintain Codegen WindBridge projection of the canonical
 *   `Common::Domain::WindBridge::Tiles` schema rows into
 *   `Generated/WindTiles.ts`; never hand-edit the projection).
 * - `Tile`: `{ ID, Surface, Method, Kind, Path, Evidence }`; `ID` is
 *   `WindBridge/<Module>/<Method>`, `Surface` is `WindBridge/<Module>`,
 *   `Path` is the Wind `Source/**` file that owns the surface, and `Evidence`
 *   is a non-empty witness (export symbol or documented contract).
 * - `WindTiles`: every Wind bridge surface, one row per surface, no
 *   duplicates: `Native` surfaces Wind synthesizes (preload globals, route
 *   table, tiers, correlation, shim, leak tracker, workbench integration,
 *   file-system provider, install pipeline), `Relay` surfaces Wind forwards
 *   to Mountain/Cocoon/Mist (`channel.call`, `channel.listen`, channel
 *   events, Mist WebSocket), `Discard` surfaces that are intentional no-ops
 *   (`registerChannel`), and `Upstream` surfaces that only carry VS Code-shaped
 *   types. The retired stub surface has no row or table (`ChannelStub.ts`,
 *   `ChannelStubMap.ts` and `WarnStub.ts` were deleted).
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
 * - Does not enumerate the generated shared surface or route rows; those are
 *   owned by the Common Surface/Transport and Route owners and Maintain
 *   Codegen, and route families are gated by `Test/RouteFamilies.test.ts`.
 * - `Kind` is product intent, not a generated classification; generated
 *   `ProductTile`/`Override` rows are owned by Maintain Codegen Surface and
 *   Protocol, not by Wind's bridge tile table.
 */

export * from "./Tiles/Type.js";

export * from "./Tiles/Value.js";

export * from "./Tiles/Function.js";
