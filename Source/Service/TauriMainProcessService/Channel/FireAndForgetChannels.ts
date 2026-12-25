// `output` deliberately NOT fire-and-forget: Mountain's
// `output:createOutputChannel`/`registerLogger` handlers return handles
// the workbench callers consume, so those calls must round-trip.
/** Channels whose `call` is fired without awaiting a reply. */

const Value = new Set(["logger"]);

export default Value;
