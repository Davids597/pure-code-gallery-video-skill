#!/usr/bin/env node
// Pure-Code Gallery Video — Cross-Platform Parallel Chrome CDP + FFmpeg Chunk Renderer
// Features:
// - Deterministic frame-stepping via window.renderAt(t) & window.__READY__
// - Staggered multi-worker Chrome CDP rendering with strict JS exception trapping
// - Uniform H.264 High yuv420p (time_base=1/15360) for lossless chunk concatenation (-c:v copy)
// - Optional synced audio muxing + 4 evenly spaced visual QA check PNGs
//
// Usage:
//   node render_chunk.mjs --src ./src --entry index.html --audio ./audio/master.wav \
//     --start 0.0 --duration 20.0 --out ./output/chunks/seg_0000_0200.mp4 \
//     --workers 3 --checks-dir ./checks --checks-prefix c1

import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.json': 'application/json; charset=utf-8',
};

function detectChromePath() {
  if (process.env.CHROME_PATH && fs.existsSync(process.env.CHROME_PATH)) return process.env.CHROME_PATH;
  const candidates = process.platform === 'win32'
    ? [
        'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
        'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
        'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
      ]
    : process.platform === 'darwin'
    ? [
        '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
        '/Applications/Chromium.app/Contents/MacOS/Chromium',
      ]
    : ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error('Could not find Chrome/Chromium executable. Pass --chrome /path/to/chrome or set CHROME_PATH.');
}

function parseArgs(argv) {
  const out = {
    src: path.resolve('src'),
    entry: 'index.html',
    audio: '',
    width: 1440,
    height: 1080,
    fps: 30,
    crf: 18,
    preset: 'medium',
    start: 0,
    duration: 20,
    out: '',
    workers: 3,
    basePort: 9260,
    checksDir: '',
    checksPrefix: '',
    chrome: '',
  };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--src') out.src = path.resolve(argv[++i]);
    else if (a === '--entry') out.entry = argv[++i];
    else if (a === '--audio') out.audio = path.resolve(argv[++i]);
    else if (a === '--width') out.width = Number(argv[++i]);
    else if (a === '--height') out.height = Number(argv[++i]);
    else if (a === '--fps') out.fps = Number(argv[++i]);
    else if (a === '--crf') out.crf = Number(argv[++i]);
    else if (a === '--preset') out.preset = argv[++i];
    else if (a === '--start') out.start = Number(argv[++i]);
    else if (a === '--duration') out.duration = Number(argv[++i]);
    else if (a === '--out') out.out = path.resolve(argv[++i]);
    else if (a === '--workers') out.workers = Math.max(1, Number(argv[++i]));
    else if (a === '--base-port') out.basePort = Number(argv[++i]);
    else if (a === '--checks-dir') out.checksDir = path.resolve(argv[++i]);
    else if (a === '--checks-prefix') out.checksPrefix = argv[++i];
    else if (a === '--chrome') out.chrome = argv[++i];
  }
  if (!out.out) throw new Error('Missing required --out <file.mp4>');
  if (!fs.existsSync(out.src)) throw new Error(`Source directory not found: ${out.src}`);
  out.chrome = out.chrome || detectChromePath();
  return out;
}

function startStaticServer(srcDir, entry) {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const cleanUrl = decodeURIComponent((req.url || '/').split('?')[0]);
      const rel = cleanUrl === '/' ? entry : cleanUrl.replace(/^\/+/, '');
      const filePath = path.join(srcDir, rel);
      if (!filePath.startsWith(srcDir) || !fs.existsSync(filePath)) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(filePath)] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port }));
  });
}

async function waitForCDP(port, timeoutMs = 20000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      const page = list.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
      if (page) return page.webSocketDebuggerUrl;
    } catch {}
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`Timed out waiting for Chrome CDP on port ${port}`);
}

function connectCDP(wsUrl) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl);
    let nextId = 1;
    const pending = new Map();
    ws.addEventListener('open', () => resolve({
      ws,
      send: (method, params = {}) => new Promise((res, rej) => {
        const id = nextId++;
        pending.set(id, { res, rej });
        ws.send(JSON.stringify({ id, method, params }));
      }),
    }));
    ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(String(ev.data));
      if (msg.id && pending.has(msg.id)) {
        const { res, rej } = pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.error) rej(new Error(msg.error.message));
        else res(msg.result);
      }
    });
    ws.addEventListener('error', reject);
  });
}

function writeBuffer(stream, buf) {
  return new Promise((resolve) => {
    if (!stream.write(buf)) stream.once('drain', resolve);
    else resolve();
  });
}

function runFfmpeg(args) {
  return new Promise((resolve, reject) => {
    const p = spawn('ffmpeg', args, { stdio: ['ignore', 'ignore', 'pipe'] });
    let err = '';
    p.stderr.on('data', (d) => { err += d.toString(); });
    p.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg exited ${code}:\n${err.slice(-900)}`))));
  });
}

async function renderSubRange({ workerId, opts, httpPort, cdpPort, startFrame, endFrame, outPartMp4, checkFrames }) {
  const userData = fs.mkdtempSync(path.join(os.tmpdir(), `pcgv_cdp_w${workerId}_`));
  const chrome = spawn(opts.chrome, [
    '--headless=new',
    '--disable-gpu',
    '--no-first-run',
    '--no-default-browser-check',
    `--window-size=${opts.width},${opts.height}`,
    `--user-data-dir=${userData}`,
    `--remote-debugging-port=${cdpPort}`,
    'about:blank',
  ], { stdio: 'ignore' });

  const ffmpeg = spawn('ffmpeg', [
    '-y',
    '-f', 'image2pipe',
    '-vcodec', 'png',
    '-framerate', String(opts.fps),
    '-i', 'pipe:0',
    '-c:v', 'libx264',
    '-preset', opts.preset,
    '-crf', String(opts.crf),
    '-pix_fmt', 'yuv420p',
    '-r', String(opts.fps),
    '-video_track_timescale', '15360',
    outPartMp4,
  ], { stdio: ['pipe', 'ignore', 'pipe'] });

  let ffErr = '';
  ffmpeg.stderr.on('data', (d) => { ffErr += d.toString(); });
  const ffDone = new Promise((res, rej) => {
    ffmpeg.on('close', (code) => (code === 0 ? res() : rej(new Error(`W${workerId} ffmpeg exited ${code}:\n${ffErr.slice(-800)}`))));
  });

  try {
    const { ws, send } = await connectCDP(await waitForCDP(cdpPort));
    await send('Page.enable');
    await send('Runtime.enable');
    await send('Emulation.setDeviceMetricsOverride', {
      width: opts.width,
      height: opts.height,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await send('Page.navigate', { url: `http://127.0.0.1:${httpPort}/${opts.entry}` });

    let ready = false;
    for (let i = 0; i < 200; i++) {
      const r = await send('Runtime.evaluate', { expression: 'Boolean(window.__READY__)', returnByValue: true });
      if (r.result?.value) { ready = true; break; }
      await new Promise((r) => setTimeout(r, 200));
    }
    if (!ready) throw new Error(`Worker ${workerId} timed out waiting for window.__READY__`);

    const total = endFrame - startFrame;
    const t0 = Date.now();
    for (let f = startFrame; f < endFrame; f++) {
      const simT = f / opts.fps;
      const evalRes = await send('Runtime.evaluate', {
        expression: `window.renderAt(${simT.toFixed(5)}); true`,
        returnByValue: true,
      });
      if (evalRes.exceptionDetails) {
        throw new Error(`Worker ${workerId} renderAt(${simT}) error: ${JSON.stringify(evalRes.exceptionDetails)}`);
      }
      const { data } = await send('Page.captureScreenshot', { format: 'png' });
      const buf = Buffer.from(data, 'base64');
      if (opts.checksDir && opts.checksPrefix && checkFrames.has(f)) {
        fs.writeFileSync(path.join(opts.checksDir, `${opts.checksPrefix}_f${f}.png`), buf);
      }
      await writeBuffer(ffmpeg.stdin, buf);
      const done = f - startFrame + 1;
      if (done % 60 === 0 || done === total) {
        console.log(`[W${workerId}] ${done}/${total} frames (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
      }
    }

    ffmpeg.stdin.end();
    await ffDone;
    ws.close();
  } finally {
    chrome.kill();
    setTimeout(() => { try { fs.rmSync(userData, { recursive: true, force: true }); } catch {} }, 500);
  }
}

async function main() {
  const opts = parseArgs(process.argv);
  const startFrame = Math.round(opts.start * opts.fps);
  const totalFrames = Math.round(opts.duration * opts.fps);
  const endFrame = startFrame + totalFrames;
  const outDir = path.dirname(opts.out);
  const tmpDir = path.join(outDir, `_tmp_${startFrame}_${endFrame}`);
  fs.mkdirSync(outDir, { recursive: true });
  fs.mkdirSync(tmpDir, { recursive: true });
  if (opts.checksDir) fs.mkdirSync(opts.checksDir, { recursive: true });

  const checkFrames = new Set();
  if (opts.checksDir && opts.checksPrefix) {
    for (const frac of [0.14, 0.42, 0.72, 0.94]) {
      checkFrames.add(startFrame + Math.floor(totalFrames * frac));
    }
  }

  const { server, port: httpPort } = await startStaticServer(opts.src, opts.entry);
  const tAll = Date.now();
  try {
    const workers = Math.min(opts.workers, Math.max(1, Math.floor(totalFrames / 30)));
    const partFiles = [];
    const tasks = [];

    for (let w = 0; w < workers; w++) {
      const f0 = startFrame + Math.floor((w * totalFrames) / workers);
      const f1 = startFrame + Math.floor(((w + 1) * totalFrames) / workers);
      if (f1 <= f0) continue;
      const partMp4 = path.join(tmpDir, `part_${w}.mp4`);
      partFiles.push(partMp4);
      tasks.push((async () => {
        if (w > 0) await new Promise((r) => setTimeout(r, w * 1200));
        return renderSubRange({
          workerId: w,
          opts,
          httpPort,
          cdpPort: opts.basePort + w,
          startFrame: f0,
          endFrame: f1,
          outPartMp4: partMp4,
          checkFrames,
        });
      })());
    }

    await Promise.all(tasks);

    const listFile = path.join(tmpDir, 'concat.txt');
    fs.writeFileSync(listFile, partFiles.map((p) => `file '${p.replace(/\\/g, '/')}'`).join('\n'), 'utf8');

    const ffArgs = ['-y', '-f', 'concat', '-safe', '0', '-i', listFile];
    if (opts.audio && fs.existsSync(opts.audio)) {
      ffArgs.push(
        '-ss', (startFrame / opts.fps).toFixed(5),
        '-t', (totalFrames / opts.fps).toFixed(5),
        '-i', opts.audio,
        '-c:v', 'copy',
        '-c:a', 'aac',
        '-b:a', '192k',
        '-movflags', '+faststart',
        '-shortest',
        opts.out
      );
    } else {
      ffArgs.push('-c:v', 'copy', '-movflags', '+faststart', opts.out);
    }
    await runFfmpeg(ffArgs);

    fs.rmSync(tmpDir, { recursive: true, force: true });
    console.log(`SUCCESS (${((Date.now() - tAll) / 1000).toFixed(1)}s): ${opts.out}`);
  } finally {
    server.close();
  }
}

main().catch((err) => { console.error(err); process.exit(1); });
