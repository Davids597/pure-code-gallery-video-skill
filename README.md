# Pure-Code Gallery Video Skill (`pure-code-gallery-video`)

> **Zero external images, zero stock footage, zero external audio** — a battle-tested, pure-code HTML5 Canvas + Procedural Audio + Parallel Chrome CDP + Lossless Chunk Concatenation pipeline for producing broadcast-grade multi-style animated videos.

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE)

## Why This Skill Exists

Traditional AI video generation suffers from character drift, style inconsistency, expensive re-renders, and zero frame-level controllability. This skill encodes a **pure-code procedural animation production workflow** proven on a 135-second, 20-art-style museum-gallery code film (`1440×1080`, `30fps`, H.264 High + AAC 192k):

- **100% Pure Code**: Procedural Canvas 2D / SVG textures, deterministic PRNG (`mulberry32`), procedural brush engines (impasto oil, sumi-e ink-wash, woodblock, pixel art, CRT/oscilloscope, vaporwave, livestream UI), and pure-JS WAV synthesis.
- **Deterministic Frame Stepping (`window.renderAt(t)`)**: No `requestAnimationFrame` jitter, zero dropped frames, exact 124 BPM beat-locked motion.
- **Zero-Waste Modular Chunk Rendering**: Produce and review ~20-second production chunks sequentially; lock approved chunks (`seg_*_approved.mp4`) and never re-render them.
- **Lossless Master Concatenation**: Stitch all approved chunks in ~4 seconds with `ffmpeg -f concat -c:v copy` (identical `time_base=1/15360`, `yuv420p`, `30fps`) and mux a continuous master soundtrack.

## Repository Structure

```text
pure-code-gallery-video-skill/
├── README.md
├── LICENSE
├── .gitignore
└── skills/
    └── pure-code-gallery-video/
        ├── SKILL.md                       # Agent SOP & production runbook
        ├── scripts/
        │   ├── render_chunk.mjs           # Parallel Chrome CDP + FFmpeg chunk renderer
        │   ├── concat_chunks.mjs          # Lossless master stitcher + ffprobe verifier
        │   └── synth_audio_template.mjs   # Pure-JS procedural WAV synthesizer starter
        ├── templates/
        │   ├── index.html                 # Deterministic canvas host (window.renderAt)
        │   ├── prng.js                    # mulberry32, clamp, smoothstep, roundRectPath
        │   └── engine_starter.js          # Multi-plate gallery camera + 3-layer parallax starter
        └── references/
            ├── art_style_recipes.md       # Procedural style & animation recipes
            └── best_fit_genres.md         # Best-fit video genres & commercial use cases
```

## Quick Start

### 1. Install as an Agent Skill
Copy `skills/pure-code-gallery-video` into your workspace `.agents/skills/` (or `~/.gemini/config/skills/`):

```bash
cp -r skills/pure-code-gallery-video /path/to/your-project/.agents/skills/
```

### 2. Prerequisites
- **Node.js** `>= 18` (built-in `WebSocket` & `fetch`)
- **Google Chrome** (or Chromium / Edge via `--chrome`)
- **FFmpeg & FFprobe** in `PATH`

### 3. Render a Production Chunk
```bash
node skills/pure-code-gallery-video/scripts/render_chunk.mjs \
  --src ./src \
  --entry index.html \
  --audio ./audio/master.wav \
  --start 0.0 \
  --duration 20.0 \
  --out ./output/chunks/seg_0000_0200.mp4 \
  --workers 3 \
  --checks-dir ./checks \
  --checks-prefix seg1
```

### 4. Losslessly Stitch Approved Chunks
```bash
node skills/pure-code-gallery-video/scripts/concat_chunks.mjs \
  --chunks ./output/chunks/seg_0000_0200_approved.mp4 ./output/chunks/seg_0200_0400_approved.mp4 \
  --audio ./audio/master.wav \
  --out ./output/master_final.mp4
```

## Push to GitHub

```bash
cd pure-code-gallery-video-skill
git init
git add .
git commit -m "feat: package pure-code-gallery-video skill"
git branch -M main
git remote add origin https://github.com/<your-username>/pure-code-gallery-video-skill.git
git push -u origin main
```

## License

MIT © 2026
