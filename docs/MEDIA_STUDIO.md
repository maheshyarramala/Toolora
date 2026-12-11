# Media Studio

Media Studio (#109) adds on-demand browser-local audio and video processing without replacing the existing Media tools (#89–#93). The existing Audio Converter, Audio Trimmer, Video Trimmer, Video to GIF, and Video Compressor remain registered and unchanged.

## Library and license review

| Package | Version | License | Purpose | Runtime dependencies / assets |
|---|---:|---|---|---|
| [Mediabunny](https://github.com/Vanilagy/mediabunny) | 1.66.7 | MPL-2.0 | Demux, decode, encode, transform, and mux media using browser WebCodecs/native codecs | TypeScript; no runtime dependencies. Its declared `@types/dom-mediacapture-transform` and `@types/dom-webcodecs` dependencies are MIT-licensed types. |
| [Mediabunny MP3 encoder](https://github.com/Vanilagy/mediabunny/tree/main/packages/mp3-encoder) | 1.66.7 | MPL-2.0 | MP3 output when native browser MP3 encoding is unavailable | Bundles a worker and WebAssembly LAME 3.100 build. LAME is LGPL-2.0-or-later; its upstream license requests attribution/linking. The package includes its license material. |

Both npm dependencies are pinned exactly in `package.json` and the lockfile. Mediabunny's MPL-2.0 permits commercial use; distributing modifications to MPL-covered source files carries source-disclosure obligations for those files. Toolora consumes the published packages without modifying their source. Vite currently includes both packages in the lazy worker bundle (about 1.3 MB uncompressed in the production build); the bundle is fetched only when a Studio task starts, not on the homepage. The MP3 encoder is registered and its nested encoder worker is started only when MP3 output is requested. Projects distributing that feature should retain the included MPL/LAME notices and review LGPL obligations for their distribution model.

Installed package contents in this checkout are approximately 12.0 MB for Mediabunny and 2.7 MB for the MP3 encoder package; these are unpacked package sizes, not the initial page payload. The encoder's upstream documentation reports roughly 130 KB gzipped for its WASM build. No model weights or network-fetched codec assets are used. The MP3 encoder's WASM is bundled into the package.

## Supported operations

| Media | Operation | Notes |
|---|---|---|
| Video | Format conversion, compression, trim, merge, mute, rotation, playback speed | Decodes and re-encodes; not stream-copy processing. |
| Video | Extract audio | Outputs MP3, WAV, FLAC, OGG, or AAC when the browser can encode the chosen codec. |
| Video | Video to GIF, frame extraction, thumbnail, metadata | GIF and frame output dimensions/counts are capped for memory safety. |
| Audio | Format conversion, compression, trim, merge, volume reduction, speed, fade in/out, metadata | Uses browser-supported decode/encode paths; WAV and MP3 output are available through the selected encoders. Merge formats include AAC where the browser supports it. |
| Audio | Audio to WAV and WAV to MP3 | MP3 encoding uses the separately licensed extension and bundled LAME WebAssembly encoder. |

Embedded subtitle extraction is not available: the browser media engine does not expose subtitle tracks for reading. The UI states this limitation and does not present subtitle extraction as an executable operation.

## Browser and codec limitations

Mediabunny uses browser-native WebCodecs and browser/OS codec implementations. Decode and encode support varies by browser, operating system, hardware, and input profile. A format/container name alone does not guarantee that its contained audio/video codec is supported. Media Studio checks encoder availability where possible and reports decode/encode failures explicitly; it does not silently rename files or promise universal MP4/H.264 support.

The MP3 extension provides an MP3 encoder through a bundled WebAssembly worker. Other output formats depend on encoders available to Mediabunny/WebCodecs. MP4/MOV/MKV/WebM do not imply that every codec combination is supported by every browser. Browser differences must be verified with real media samples on Chrome, Firefox, and Safari/Edge before deployment.

Compression always re-encodes. The Studio reports the resulting byte size, but does not claim the output is smaller or lossless. Merging decodes and re-encodes tracks into one timeline; it is not stream-copy merging. Audio/video speed changes alter timestamps and audio sample rate, so audio pitch changes with playback speed.

## Privacy, performance, and cleanup

- The Studio React component is lazy-loaded; the processing worker is created only after the user starts an operation. The homepage does not initialize Mediabunny or FFmpeg.
- Media is processed in a module Web Worker. Files and results are not uploaded or persisted. A download happens only when the user explicitly selects Download.
- Worker cancellation terminates the worker immediately; worker inputs and temporary sample/canvas buffers are then released with that worker. The worker also disposes parsed inputs and closes sample sources during normal/error completion.
- Input limits are 100 MB per audio file and 200 MB per video file. Merge batches are capped at those same combined byte limits, accept at most five files, and have a five-minute total duration. Individual inputs are capped at five minutes. Video output is capped at 1280 pixels per side and 30 frames per second.
- Frame export is capped at 30 PNGs, 640 pixels wide. GIF generation uses at most 40 frames, 480 pixels wide, and a five-second sampling window. These caps reduce, but do not eliminate, browser memory pressure.
- Conversion uses an in-memory output target. The input, decoded frames, and encoded output can coexist in memory; use smaller/shorter files on mobile devices. No fixed output-size guarantee is possible because actual memory consumption depends on codec, resolution, browser, and device.
- Encrypted, malformed, unsupported, or undecodable files fail with an explicit error. Some containers may expose incomplete metadata or tracks.

## Validation and tests

Automated coverage validates file count and size limits, metadata operation selection, UI results, and that subtitle extraction is disclosed rather than falsely offered. Existing media engine regression tests remain in place. Real codec output, long-duration behavior, and mobile memory use require browser/device tests using the deployment checklist in `DEPLOYMENT_GUIDE.md`.
