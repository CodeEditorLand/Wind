/**
 * # Wind/Source/Service/DisposableLeakTracker.ts: dev-only disposable leak tracker behind the `__TRACK_DISPOSABLES__` define.
 *
 * @module Service/DisposableLeakTracker
 *
 * ## Contract
 *
 * - `IsLeakTrackingEnabled()` is true only when `__TRACK_DISPOSABLES__` is defined and strictly `true`.
 * - `InstallDisposableLeakTracker(LoggerOverride?)` allocates the two `WeakSet`s once, publishes `window.__WindDisposableLeakTracker = { Register, Track }`, and returns `false` when the flag is off or `WeakSet` is unavailable.
 * - `TrackDisposable(Value)` returns `Value` unchanged and, after `ReportDelay` (3000 ms), warns with the captured stack when `Value` was never passed to `RegisterDisposable`.
 * - `RegisterDisposable(Value)` marks a value as disposed or parented so its deferred check stays silent.
 *
 * ## Limits
 *
 * - Every exported function is a no-op until `InstallDisposableLeakTracker` has succeeded.
 * - Warnings go only to the installed logger; a missing logger silences them.
 * - Nothing on this path throws; capture, timer and logger failures degrade to no-ops.
 */

export * from "./DisposableLeakTracker/Function.js";
