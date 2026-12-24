/**
 * # Wind/Source/Service/ServerWebSocketClient.ts: ServerWS renderer client (vanilla IPC over WebSocket).
 *
 * @module Service/ServerWebSocketClient
 *
 * ## Contract
 *
 * - `CreateServerWebSocketClient(URL, Options?)` connects a WebSocket to the
 *   Node server (`ws://127.0.0.1:<port>/...`, Rest `Flavor::Server` /
 *   `serve.js` `server-main.js` + `webClientServer.js`) and returns the
 *   renderer `IMainProcessService`/`ChannelClient` over the vanilla
 *   `ipc.net.js` wire: an `ISocket`-shaped adapter (`write(buffer)`,
 *   `drain()`, `onData`, `onClose`, `traceSocketEvent`) wrapped by vanilla
 *   `Protocol` + `Client` (`IPCClient`), so frames use the 13-byte
 *   `ProtocolMessage` header (`type|id|ack|length`) and the vanilla
 *   `ChannelClient`/`ChannelServer` VQL payloads - no Wind-private framing.
 * - The adapter sets `binaryType = "arraybuffer"`, forwards `send` bytes as a
 *   binary WebSocket frame, and delivers incoming `ArrayBuffer`/`Uint8Array`/
 *   `Blob` frames to `onData`; a socket `close` fires `onClose` and rejects
 *   `drain`.
 * - `CloseServerWebSocketClient(Client)` disposes the vanilla client/protocol
 *   and closes the WebSocket.
 * - `MUST` be selected only for `RendererPlan(Route).Renderer === "ServerWS"`
 *   (R1/R2/R11/R12/R20/R27/R28/R29/R33/R38) via `SelectTransport(Route)`;
 *   `RendererPlan(Route).Bridge` is `"ServerWS"` and
 *   `MainProcessService` is `"None"` (Wind's own bridge is not in that path).
 * - `MUST` fail loudly when WebSocket is unavailable or the connection closes;
 *   no silent drop.
 *
 * ## Limits
 *
 * - Does not run a real server or TLS/tunnel; the gate pairs the client with
 *   a fake WebSocket and a vanilla `Protocol` + `ChannelServer` on the server
 *   side.
 * - Only binary frames are handled; a text frame is ignored (traced).
 */

export * from "./ServerWebSocketClient/Type.js";

export * from "./ServerWebSocketClient/Function.js";
