# MarinoStudio

A desktop-oriented video editor that runs in the browser. React, TypeScript, Vite, and Material UI power the workspace. Dexie stores projects and media in IndexedDB. FFmpeg.wasm renders the final video in a worker.

## Run locally

Use Node.js 24 and pnpm 11.

```sh
pnpm install
pnpm dev
```

Open **Open project → Open demo** to try a six-second composition with two original illustrations, a title, and a synthesized soundtrack. The demo graphics and sound are generated locally and dedicated to the public domain under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).

## Edit and export

- Import local MP4, WebM, PNG, JPEG, WebP, MP3, or WAV files using **Import Media** or by dropping files into the library. Supported codecs depend on the browser.
- Drag a library asset onto a compatible track or use the plus button to append it. Use separate visual tracks for overlays. Higher visual tracks appear above lower ones.
- Drag clips to move them and drag their handles to trim. If a clip would overlap another clip on the same track, placement advances to the next free interval. Right-click a clip to split, duplicate, or delete it. Use each track's options menu to reorder or delete the track.
- Select a clip to edit its properties. Numeric, text, and color fields apply when you leave the field. The preview can switch between the selected library source and the composition.
- Select **Export** to render MP4 or WebM at 480p, 720p, or 1080p and 30 fps. Resolution refers to the shorter edge for portrait output. Download the result after rendering.
- Projects save automatically in this browser. Wait for **Saved locally** before closing the page. Use **Open project** to restore or delete local projects. Clearing site data removes saved projects and media.

| Shortcut | Action |
| --- | --- |
| Space | Play or pause the composition when workspace focus allows |
| S | Split selected clip at the playhead |
| Delete | Delete selected clip |
| Ctrl/Cmd + D | Duplicate selected clip |
| Ctrl/Cmd + Z | Undo |
| Ctrl/Cmd + Shift + Z | Redo |
| Ctrl/Cmd + S | Save |
| Escape | Clear clip selection |

## Verify and deploy

```sh
pnpm typecheck
pnpm lint
pnpm test
pnpm build
pnpm preview
```

The included Netlify configuration builds the static site and serves `dist/`. When connecting the parent repository, select `video` as the base directory. Browser storage is scoped to the deployed origin. The generated FFmpeg JavaScript and WebAssembly assets are served from the same origin and loaded when an export starts. The [FFmpeg.wasm source](https://github.com/ffmpegwasm/ffmpeg.wasm/tree/v0.12.10) and bundled libraries carry their own licenses.

### Production bundle

Vite 8.4 groups React and Material UI into two vendor chunks using Rolldown's `output.codeSplitting`. The editor entry is 271.99 kB, React is 218.23 kB, and Material UI is 321.65 kB. The largest chunk was 812.72 kB before the split. Initial JavaScript totals about 812.46 kB minified and 255.13 kB gzip, close to the original 812.72 kB and 254.86 kB gzip.

The demo and the export engine load through dynamic imports. FFmpeg's worker and its 32.23 MB WASM asset are fetched when an export starts. Material UI's named imports are tree-shaken, and icons use per-icon paths.

## Known limits

- This editor targets short projects on desktop browsers. Export uses a single-worker WASM encoder, holds referenced files in memory, and can be slow or exceed device memory for large inputs. IndexedDB quotas vary by browser.
- Preview sync and color conversion can differ slightly from the encoded output. Playback can stutter with several high-resolution layers. Audio uses an icon in the library.
- Project files stay on the device. Browsers can reclaim unsafeguarded site storage. Editing history lasts for the current open project session.

