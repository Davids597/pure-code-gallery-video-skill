#!/usr/bin/env node
// Pure-Code Procedural WAV Synthesizer Starter (Zero External Audio Assets!)
// Generates a beat-locked 124 BPM stereo 16-bit PCM WAV soundtrack.
// Usage: node synth_audio_template.mjs --duration 60 --bpm 124 --out ./audio/master.wav

import fs from 'node:fs';
import path from 'node:path';

const SR = 44100;

function parseArgs(argv) {
  const out = { duration: 60, bpm: 124, out: path.resolve('audio/master.wav') };
  for (let i = 2; i < argv.length; i++) {
    if (argv[i] === '--duration') out.duration = Number(argv[++i]);
    else if (argv[i] === '--bpm') out.bpm = Number(argv[++i]);
    else if (argv[i] === '--out') out.out = path.resolve(argv[++i]);
  }
  return out;
}

function writeWavStereo16(filePath, left, right, sampleRate = SR) {
  const n = left.length;
  const buf = Buffer.alloc(44 + n * 4);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + n * 4, 4);
  buf.write('WAVEfmt ', 8);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20); // PCM
  buf.writeUInt16LE(2, 22); // Stereo
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * 4, 28);
  buf.writeUInt16LE(4, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(n * 4, 40);

  let off = 44;
  for (let i = 0; i < n; i++) {
    const l = Math.max(-1, Math.min(1, left[i]));
    const r = Math.max(-1, Math.min(1, right[i]));
    buf.writeInt16LE(Math.round(l * 32767), off);
    buf.writeInt16LE(Math.round(r * 32767), off + 2);
    off += 4;
  }
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, buf);
}

function main() {
  const opts = parseArgs(process.argv);
  const totalSamples = Math.round(opts.duration * SR);
  const left = new Float32Array(totalSamples);
  const right = new Float32Array(totalSamples);
  const beatSec = 60 / opts.bpm;
  const chords = [
    [220.0, 261.63, 329.63], // Am
    [174.61, 220.0, 261.63], // F
    [130.81, 196.0, 261.63], // C
    [196.0, 246.94, 293.66], // G
  ];

  for (let i = 0; i < totalSamples; i++) {
    const t = i / SR;
    const beatIdx = Math.floor(t / beatSec);
    const beatPos = (t % beatSec) / beatSec;
    const chord = chords[Math.floor(beatIdx / 4) % chords.length];

    // Punchy synth kick on every beat
    const kickEnv = Math.exp(-beatPos * 14);
    const kickFreq = 48 + 95 * Math.exp(-beatPos * 26);
    const kick = Math.sin(2 * Math.PI * kickFreq * (beatPos * beatSec)) * kickEnv * 0.36;

    // Warm bass + arpeggio pad
    const bass = Math.sin(2 * Math.PI * (chord[0] * 0.5) * t) * (0.18 * Math.exp(-beatPos * 3.5));
    const arpNote = chord[Math.floor((t / (beatSec * 0.5)) % chord.length)] * 2;
    const arp = Math.sin(2 * Math.PI * arpNote * t) * Math.exp(-((t % (beatSec * 0.5)) / (beatSec * 0.5)) * 7) * 0.14;

    // Smooth fade-in / fade-out
    const fade = Math.min(1, t / 0.8) * Math.min(1, (opts.duration - t) / 1.5);
    left[i] = Math.tanh((kick + bass + arp * 1.05) * fade);
    right[i] = Math.tanh((kick + bass + arp * 0.95) * fade);
  }

  writeWavStereo16(opts.out, left, right, SR);
  console.log(`Synthesized ${opts.duration}s @ ${opts.bpm} BPM -> ${opts.out}`);
}

main();
