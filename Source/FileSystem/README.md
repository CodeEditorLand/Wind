# FileSystem Provider Service

Mountain-backed file system provider for VSCode browser workbench.

## Overview

This service enables the VSCode browser workbench to access the file system
through [`Mountain`][Mountain] ⛰️'s Tauri IPC handlers. It implements a
VSCode-like `IFileSystemProvider` interface that communicates with
[`Mountain`][Mountain] ⛰️'s file system operations.

## Architecture

```
VSCode Browser Workbench
    ↓ (IFileSystemProvider interface)
FileSystemProvider (Wind/TypeScript)
    ↓ (Tauri IPC Commands)
Mountain IPC Handlers (Rust)
    ↓ (FileSystemReader/FileSystemWriter)
Native File System
```

## Features

- **File Operations**: Read, write (byte-exact `{ buffer: number[] }`), delete,
  exists, copy, move, rename and overwrite-aware `renameFileAtomic` files, plus
  `readBinary`/`writeBinary` raw-byte helpers and `realpath` canonical URI
  resolution
- **Directory Operations**: List contents, create, remove directories
- **Metadata**: Get file statistics (size, type, timestamps)
- **URI Handling**: Convert between VSCode URIs (`file:///path/to/file`) and
  file system paths
- **Error Handling**: Comprehensive error types for different failure modes
- **File Watching**: The provider registers `file:watch` and disposes it through
  `file:unwatch`; `FileSystemProvider.watch(uri, options)` exposes the same
  disposable on the service interface; [`Mountain`][Mountain] ⛰️ emits changes as
  `sky://vfs/fileChange`
- **Plain Async API**: File operations return plain `Promise`s and throw typed
  `FileSystemProviderError` subclasses

## [`Mountain`][Mountain] ⛰️ IPC Commands

The service invokes these [`Mountain`][Mountain] ⛰️ IPC commands. Channel names
come from `Element/Common/Configuration/Source/Workbench/IPC/Channel.rs`,
mirrored by `Element/Wind/Source/IPC/Channel.Table.ts` (re-exported by
`Channel.ts`). [`Mountain`][Mountain] ⛰️ handles them under
`Element/Mountain/Configuration/Source/IPC/WindServiceHandlers/Native/FileSystem/`.

| Command                 | Description                          | Parameters                                                            |
| ----------------------- | ------------------------------------ | --------------------------------------------------------------------- |
| `file:read`             | Read file contents                   | `path: string`                                                        |
| `file:readBinary`       | Read raw file bytes                  | `path: string` -> `{ buffer: <base64> }`                              |
| `file:write`            | Write file contents                  | `path: string`, `content: string \| { buffer: number[] }`             |
| `file:writeBinary`      | Write raw file bytes                 | `path: string`, `content: string \| number[] \| { buffer }`           |
| `file:stat`             | Get file metadata                    | `path: string`                                                        |
| `file:exists`           | Probe whether a path exists          | `path: string`                                                        |
| `file:realpath`         | Canonicalize a path                  | `path: string` -> VS Code `URIComponents`                             |
| `file:delete`           | Delete file/directory                | `path: string`                                                        |
| `file:copy`             | Copy file/directory                  | `source: string`, `destination: string`                               |
| `file:move`             | Move/rename file/directory           | `source: string`, `destination: string`                               |
| `file:rename`           | Rename file/directory                | `source: string`, `destination: string`                               |
| `file:renameFileAtomic` | Rename, replacing an existing target | `source: string`, `destination: string`, `{ overwrite?: boolean }`    |
| `file:mkdir`            | Create directory                     | `path: string`, `recursive: boolean`                                  |
| `file:readdir`          | List directory contents              | `path: string`                                                        |
| `file:watch`            | Register a file watcher              | `path: string`, `options: { recursive: boolean, excludes: string[] }` |
| `file:unwatch`          | Cancel a file watcher                | `token: string`                                                       |

## Usage

### Basic Usage

```typescript
import { FileSystemProvider } from "./FileSystem/index.js";

// Read a file
const content = await FileSystemProvider.readFile("file:///path/to/file.txt");
console.log(content);

// List directory
const entries = await FileSystemProvider.readdir("file:///path/to/dir");
console.log(entries);

// Get file stats
const stats = await FileSystemProvider.stat("file:///path/to/file.txt");
console.log(stats);
```

### Using URIs

```typescript
import { URI } from "./FileSystem/index.js";

// Create a file URI
const fileURI = URI.file("/path/to/file.txt");
console.log(fileURI.toString()); // "file:///path/to/file.txt"

// Parse a URI
const parsed = URI.parse("file:///path/to/file.txt");
console.log(parsed.fsPath); // "/path/to/file.txt"
console.log(parsed.path); // "/path/to/file.txt"
console.log(parsed.toString()); // "file:///path/to/file.txt"
```

### Error Handling

```typescript
import {
	FileExistsError,
	FileNotFoundError,
	PermissionError,
	toFileSystemProviderError,
} from "./FileSystem/index.js";

try {
	// ...
} catch (error) {
	const fsError = toFileSystemProviderError(
		error,
		"readFile",
		"/path/to/file",
	);

	if (fsError instanceof FileNotFoundError) {
		console.log("File not found:", fsError.message);
	} else if (fsError instanceof PermissionError) {
		console.log("Permission denied:", fsError.message);
	}
}
```

### URI-Object Provider

```typescript
import { FileSystemProvider, URI } from "./FileSystem/index.js";

// The underlying IFileSystemProvider works with URI objects directly
const provider = FileSystemProvider.provider;

const content = await provider.readFile(URI.file("/path/to/file.txt"));
```

## File Types

```typescript
import { FileType } from "./FileSystem/index.js";

if (stats.type === FileType.File) {
	console.log("This is a file");
} else if (stats.type === FileType.Directory) {
	console.log("This is a directory");
} else if (stats.type === FileType.SymbolicLink) {
	console.log("This is a symbolic link");
}
```

## Module Structure

```
FileSystem/
├── Type/
│   ├── FileType.ts              # File type enumeration
│   ├── URI.ts                   # VSCode-like URI class
│   ├── FileSystemType.ts        # Interface and type definitions
│   └── index.ts                 # Type exports
├── Interface/
│   └── FileSystemProvider.ts    # Service interface
├── Implementation/
│   ├── FileSystemProviderImplementation.ts  # Live implementation
│   └── MountainCommands.ts                  # Mountain IPC command names
├── Error/
│   ├── FileSystemProviderError.ts           # Error classes
│   └── index.ts                             # Error exports
├── index.ts                        # Main exports
└── README.md                       # This file
```

## Integration with VSCode Browser Workbench

[`Wind`][Wind] 🍃's `WorkbenchIntegrationImplementation` wraps
`FileSystemProvider.provider` in a string-URI adapter. It exposes the wrapper as
`window.__MOUNTAIN_FS_PROVIDER__` and stores the scheme in
`window.__MOUNTAIN_FS_SCHEME__`.

```typescript
// In Wind's WorkbenchIntegrationImplementation
import FileSystemProvider from "../../FileSystem/Implementation/FileSystemProviderImplementation.js";
import { URI } from "../../FileSystem/Type/URI.js";

const provider = FileSystemProvider.provider;

// The workbench passes string URIs; the adapter parses them for the provider.
const vscodeProvider = {
	readFile: (uri: string) => provider.readFile(URI.parse(uri)),
	// ...the remaining file operations follow the same pattern
};

window.__MOUNTAIN_FS_PROVIDER__ = vscodeProvider;
window.__MOUNTAIN_FS_SCHEME__ = "file";
```

The browser workbench exposes no provider registration or service collection, so
[`Wind`][Wind] 🍃 publishes the wrapper through these window globals. The
workbench then uses the provider for file operations.

## Future Enhancements

- **Watch errors**: Surface asynchronous watch errors instead of swallowing them
- **Search**: Implement recursive file search functionality
- **Permissions**: Add more granular permission checking

## Verification Checklist

- [x] Read files from [`Mountain`][Mountain] ⛰️ via Tauri IPC
- [x] List directory contents
- [x] Handle errors gracefully
- [x] Convert URIs to paths correctly
- [x] VSCode-like IFileSystemProvider interface
- [x] Plain async API with typed errors
- [x] File watching on the URI-object provider
- [x] Binary helpers (`readBinary`/`writeBinary`), `realpath` and
      `renameFileAtomic`
- [ ] Integration testing with browser workbench

## Related Documentation

- [Mountain IPC Handlers](https://github.com/CodeEditorLand/Mountain/tree/Current/Configuration/Source/IPC/WindServiceHandlers/FileSystem)
- [Wind IPC Service](https://github.com/CodeEditorLand/Wind/tree/Current/Source/IPC/Channel.Table.ts)
- [Sky Browser Workbench](https://github.com/CodeEditorLand/Wind/tree/Current/Source/Service/TauriMainProcessService.ts)

---

## Reference Links 🔗

[Air]: https://github.com/CodeEditorLand/Air
[Cache]: https://github.com/CodeEditorLand/Cache
[Cocoon]: https://github.com/CodeEditorLand/Cocoon
[Common]: https://github.com/CodeEditorLand/Common
[Echo]: https://github.com/CodeEditorLand/Echo
[Editor]: https://github.com/DependencyCodeEditorLand/Editor
[Exchange]: https://github.com/CodeEditorLand/Exchange
[Grove]: https://github.com/CodeEditorLand/Grove
[Land]: https://github.com/CodeEditorLand/Land
[Maintain]: https://github.com/CodeEditorLand/Maintain
[Mist]: https://github.com/CodeEditorLand/Mist
[Mountain]: https://github.com/CodeEditorLand/Mountain
[Rest]: https://github.com/CodeEditorLand/Rest
[SideCar]: https://github.com/CodeEditorLand/SideCar
[Sky]: https://github.com/CodeEditorLand/Sky
[Vine]: https://github.com/CodeEditorLand/Vine
[Water]: https://github.com/CodeEditorLand/Water
[Wind]: https://github.com/CodeEditorLand/Wind
[Worker]: https://github.com/CodeEditorLand/Worker
