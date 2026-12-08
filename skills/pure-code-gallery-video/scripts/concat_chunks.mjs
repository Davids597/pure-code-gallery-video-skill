#!/usr/bin/env node
// Pure-Code Gallery Video — Lossless Master Concatenation & Stream Verifier
// Verifies identical H.264 stream parameters across all approved chunks, then losslessly
// concatenates (-c:v copy) and muxes the continuous master WAV soundtrack to AAC 192k.
//
// Usage:
//   node concat_chunks.mjs --chunks seg1.mp4 seg2.mp4 ... --audio master.wav --out master_final.mp4

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

function parseArgs(argv) {
  const out = { chunks: [], audio: '', out: '' };
  let mode = '';
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--chunks') { mode = 'chunks'; continue; }
    if (a === '--audio') { out.audio = path.resolve(argv[++i]); mode = ''; continue; }
    if (a === '--out') { out.out = path.resolve(argv[++i]); mode = ''; continue; }
    if (mode === 'chunks') out.chunks.push(path.resolve(a));
  }
  if (!out.chunks.length) throw new Error('Missing --chunks <seg1.mp4> <seg2.mp4> ...');
  if (!out.out) throw new Error('Missing --out <master_final.mp4>');
  return out;
}

function probeVideo(file) {
  const raw = execFileSync('ffprobe', [
    '-v', 'error',
    '-select_streams', 'v:0',
    '-show_entries', 'stream=codec_name,profile,pix_fmt,width,height,r_frame_rate,time_base,nb_frames',
    '-of', 'json',
    file,
  ], { encoding: 'utf8' });
  const stream = JSON.parse(raw).streams?.[0];
  if (!stream) throw new Error(`No video stream found in ${file}`);
  return stream;
}

function main() {
  const opts = parseArgs(process.argv);
  let ref = null;
  let totalFrames = 0;

  for (const f of opts.chunks) {
    if (!fs.existsSync(f)) throw new Error(`Chunk not found: ${f}`);
    const s = probeVideo(f);
    totalFrames += Number(s.nb_frames || 0);
    const sig = `${s.codec_name}|${s.profile}|${s.pix_fmt}|${s.width}x${s.height}|${s.r_frame_rate}|${s.time_base}`;
    if (!ref) ref = sig;
    else if (sig !== ref) {
      throw new Error(`Stream mismatch in ${path.basename(f)}:\n  Expected: ${ref}\n  Actual:   ${sig}`);
    }
    console.log(`[OK] ${path.basename(f)} (${s.nb_frames} frames, ${sig})`);
  }

  const outDir = path.dirname(opts.out);
  fs.mkdirSync(outDir, { recursive: true });
  const listPath = path.join(outDir, '_concat_master.txt');
  fs.writeFileSync(listPath, opts.chunks.map((c) => `file '${c.replace(/\\/g, '/')}'`).join('\n'), 'utf8');

  const args = ['-y', '-f', 'concat', '-safe', '0', '-i', listPath];
  if (opts.audio && fs.existsSync(opts.audio)) {
    args.push('-i', opts.audio, '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', '-shortest', opts.out);
  } else {
    args.push('-c:v', 'copy', '-movflags', '+faststart', opts.out);
  }

  execFileSync('ffmpeg', args, { stdio: 'inherit' });
  fs.rmSync(listPath, { force: true });

  const finalInfo = execFileSync('ffprobe', [
    '-v', 'error',
    '-show_entries', 'format=duration,size,bit_rate',
    '-show_entries', 'stream=codec_type,codec_name,width,height,r_frame_rate,nb_frames,sample_rate,channels',
    '-of', 'default=noprint_wrappers=1',
    opts.out,
  ], { encoding: 'utf8' });

  console.log(`\n=== MASTER STITCH COMPLETE (${totalFrames} expected frames) ===\n${finalInfo}`);
}

main();
