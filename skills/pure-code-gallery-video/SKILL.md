---
name: pure-code-gallery-video
description: >-
  End-to-end pure-code animation production workflow for creating multi-style,
  art-history, IP-crossing, or horizontal-gallery code videos (Canvas 2D +
  procedural textures + deterministic PRNG + procedural WAV music + parallel
  Chrome CDP chunk rendering + lossless FFmpeg concatenation) with zero
  external image or audio downloads. Use when the user asks to build a pure-code
  multi-style animation, art-history gallery scroll video, brand IP style-morph
  film, or deterministic browser-rendered MP4 video.
---

# Pure-Code Gallery Video Production Skill

Produce broadcast-grade, 100% pure-code multi-style animated films (`1440×1080` or `1920×1080`, `30fps`, H.264 High `yuv420p` CRF 18, AAC 192k) with zero external images or audio assets.

## Core Architecture Principles

1. **100% Deterministic Frame Stepping**:
   - Never use `Math.random()` or wall-clock `Date.now()` in rendering. Use seeded `mulberry32` from [prng.js](./templates/prng.js).
   - Expose `window.renderAt(t)` and `window.__READY__ = true` on the entry HTML page (see [index.html](./templates/index.html)).
2. **Era-Adaptive Protagonist + `drawBg` / `drawFg` Layering**:
   - The protagonist adapts its palette, stroke medium, attire, wheels/props, and accessories to match each scene's art style while preserving unmistakable silhouette & brand/IP identity.
   - Split scenes with foreground occluders (bridges, desks, smartphone UI frames, trees, curtains) into `drawBg(ctx, x, y, w, h, t, sc)` and `drawFg(ctx, x, y, w, h, t, sc)` so the protagonist passes *inside* the world rather than pasted on top.
3. **True Motion Hygiene (Zero Static Scenes, Zero Teleportation)**:
   - Every scene must have **3-layer parallax** (far `0.55–0.68×`, mid `0.80–0.88×`, foreground `1.0×`), **living background elements**, and **protagonist-triggered interaction** (`pelicanLocalX` / `uInPlate` proximity state machines).
   - **Never use modulo `%` wrapping** for walking characters, stampeding herds, or traveling vehicles inside a visible plate (it causes teleportation glitches). Use monotonic clamped progress `clamp(t - tStart, 0, span) * speed`.
   - Cache heavy static brush layers (e.g., 2,000-stroke impasto skies, Fan Kuan mountain textures) once onto offscreen `<canvas>` buffers so live 30fps rendering stays fast.
4. **Zero-Waste Modular Chunk Production**:
   - Render the film in **~15–27 second production chunks** (matching exact frame boundaries at 30fps) via [render_chunk.mjs](./scripts/render_chunk.mjs).
   - Inspect 4 evenly spaced check PNGs from every chunk before presenting it to the user.
   - Lock each user-approved chunk as `output/chunks/seg_XXXX_YYYY_approved.mp4`. **Never re-render already-approved chunks.**
   - Once the final chunk is approved, losslessly stitch all locked chunks (`-c:v copy`) and mux the continuous master WAV soundtrack using [concat_chunks.mjs](./scripts/concat_chunks.mjs).

---

## Step-by-Step Production Workflow

### Phase 1: Creative Blueprint & Timeline Lock
1. Confirm with the user:
   - Protagonist / IP design & signature elements (e.g., brand colors, props, silhouette).
   - Scene list (e.g., 10–20 styles/eras), aspect ratio (`1440×1080` 4:3 gallery or `1920×1080` 16:9), total duration, and BPM (default `124 BPM`).
2. Design the exact timeline table (cover/intro → montage → gallery plates → finale) and lock frame counts per chunk so every chunk boundary falls cleanly on an integer frame (`Math.round(start * 30)`).

### Phase 2: Procedural Master Audio Synthesis
1. Start from [synth_audio_template.mjs](./scripts/synth_audio_template.mjs) to synthesize a continuous master `.wav` (`44.1 kHz`, 16-bit stereo) matching the exact film duration and BPM.
2. Verify exact duration with `ffprobe` before rendering any video chunks.

### Phase 3: Engine, Protagonist & Scene Implementation
1. Copy starter files from `templates/` (`index.html`, `prng.js`, `engine_starter.js`) into your project `src/`.
2. Consult [art_style_recipes.md](./references/art_style_recipes.md) for proven procedural rendering recipes (impasto flow-fields, sumi-e ink-wash, woodblock, 8-bit pixel grids, CRT/oscilloscope, vaporwave, livestream UI, press conference finale).
3. Ensure `renderAt(t)` handles:
   - `beat = Math.pow(Math.max(0, Math.cos(t * Math.PI * (BPM / 60))), 4)` for beat-synced motion.
   - `sceneCtx = { t, beat, camOffset, heroLocalX, uInPlate }` passed into every plate's `drawBg` / `drawFg`.

### Phase 4: Chunk-by-Chunk Parallel Rendering & Visual QA
1. Run [render_chunk.mjs](./scripts/render_chunk.mjs) for Chunk 1 (Note: on Windows sandboxes, Chrome CDP port binding requires running outside the sandbox):
   ```bash
   node scripts/render_chunk.mjs \
     --src ./src --entry index.html --audio ./audio/master.wav \
     --start 0.0 --duration 20.0 --out ./output/chunks/seg_0000_0200.mp4 \
     --workers 3 --checks-dir ./checks --checks-prefix c1
   ```
2. **Mandatory QA before showing the user**:
   - Run `ffprobe` to verify `duration`, `width×height`, `r_frame_rate=30/1`, `time_base=1/15360`, `h264 + aac`.
   - Visually inspect all 4 exported check PNGs (`c1_f*.png`) for blank frames, text/UI overlap, protagonist clipping, or dead static scenes.
3. Deliver the chunk to the user and **wait for approval**.
   - If revisions are requested, inspect the chunk, propose a concise revision plan, confirm, update ONLY the affected scenes, and re-render ONLY that chunk.
   - Once approved, copy to `seg_XXXX_YYYY_approved.mp4` and advance to the next chunk.

### Phase 5: Lossless Master Concatenation & Final Verification
1. After the final chunk is approved and locked, run [concat_chunks.mjs](./scripts/concat_chunks.mjs):
   ```bash
   node scripts/concat_chunks.mjs \
     --chunks output/chunks/seg_0000_0200_approved.mp4 ... \
     --audio audio/master.wav \
     --out output/master_final.mp4
   ```
2. The script automatically verifies identical codec/resolution/fps/`time_base` across all chunks, stitches with `-c:v copy` (zero quality loss, ~4s total), muxes the continuous master WAV to AAC 192k with `+faststart`, and prints the final `ffprobe` report.

---

## Reference Guides
- [Procedural Art-Style & Motion Recipes](./references/art_style_recipes.md)
- [Best-Fit Video Styles & Commercial Use Cases](./references/best_fit_genres.md)
