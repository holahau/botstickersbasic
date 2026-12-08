// Conversión con ffmpeg: video -> webp animado (sin audio) + ogg/opus + waveform.
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { writeFile, readFile, unlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import webp from 'node-webpmux';

const run = promisify(execFile);
const FFMPEG = process.env.FFMPEG_PATH || 'ffmpeg';
const FFPROBE = process.env.FFPROBE_PATH || 'ffprobe';

export const MAX_SECONDS = 15;
const MAX_STICKER_BYTES = 1000 * 1024;
const WAVEFORM_BARS = 32;

const tmp = (ext) => join(tmpdir(), `ss_${randomBytes(6).toString('hex')}${ext}`);
const rm = (...files) => Promise.all(files.map((f) => unlink(f).catch(() => {})));

const filtro = (fps, completo) =>
  completo
    // "completo": se ve todo el video, con bordes transparentes
    ? `fps=${fps},scale=512:512:force_original_aspect_ratio=decrease:flags=lanczos,format=rgba,` +
      'pad=512:512:(512-iw)/2:(512-ih)/2:color=0x00000000'
    // por defecto: llena el cuadrado recortando el centro
    : `fps=${fps},scale=512:512:force_original_aspect_ratio=increase:flags=lanczos,format=rgba,crop=512:512`;

// [fps, calidad]: se prueba de mejor a peor hasta que pese <= ~1 MB
const LEVELS = [[12, 60], [12, 40], [12, 25], [10, 12], [8, 5]];

async function probe(input) {
  const { stdout } = await run(FFPROBE, [
    '-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', input,
  ], { timeout: 15000 });
  const n = Number(stdout.trim());
  return Number.isFinite(n) && n > 0 ? n : 0;
}

async function hasAudio(input) {
  const { stdout } = await run(FFPROBE, [
    '-v', 'error', '-select_streams', 'a:0', '-show_entries', 'stream=codec_type', '-of', 'csv=p=0', input,
  ], { timeout: 15000 });
  return stdout.trim().length > 0;
}

async function toAnimatedWebp(input, seconds, completo) {
  const out = tmp('.webp');
  try {
    for (const [fps, q] of LEVELS) {
      await run(FFMPEG, [
        '-y', '-i', input, '-t', String(seconds), '-an',
        '-vf', filtro(fps, completo),
        '-c:v', 'libwebp', '-lossless', '0', '-q:v', String(q),
        '-compression_level', '4', '-loop', '0', '-pix_fmt', 'yuva420p', out,
      ], { timeout: 120000 });
      const buf = await readFile(out);
      if (buf.length <= MAX_STICKER_BYTES) return buf;
    }
    throw new Error('El sticker pesa demasiado, prueba con un video más corto.');
  } finally {
    await rm(out);
  }
}

async function waveformOf(oggPath) {
  const { stdout } = await run(FFMPEG, [
    '-v', 'error', '-i', oggPath, '-f', 's16le', '-ac', '1', '-ar', '8000', '-',
  ], { encoding: 'buffer', maxBuffer: 64 * 1024 * 1024, timeout: 60000 });
  const samples = stdout.length >> 1;
  if (!samples) return null;
  const per = Math.max(1, Math.floor(samples / WAVEFORM_BARS));
  const peaks = new Array(WAVEFORM_BARS).fill(0);
  for (let b = 0; b < WAVEFORM_BARS; b++) {
    const end = Math.min(samples, (b + 1) * per);
    for (let i = b * per; i < end; i++) {
      peaks[b] = Math.max(peaks[b], Math.abs(stdout.readInt16LE(i * 2)));
    }
  }
  const max = Math.max(...peaks) || 1;
  return Buffer.from(peaks.map((p) => Math.round((p / max) * 99)));
}

async function toOpus(input, seconds) {
  const out = tmp('.ogg');
  try {
    await run(FFMPEG, [
      '-y', '-i', input, '-vn', '-map', '0:a:0',
      '-af', 'aresample=48000:async=1:first_pts=0',
      '-t', String(seconds), '-c:a', 'libopus', '-b:a', '48k', '-ac', '1', '-ar', '48000',
      '-application', 'audio', '-map_metadata', '-1', out,
    ], { timeout: 120000 });
    const audio = await readFile(out);
    return { audio, waveform: await waveformOf(out) };
  } finally {
    await rm(out);
  }
}

// Metadatos EXIF del paquete de stickers
async function addExif(webpBuffer, pack, author) {
  const json = Buffer.from(JSON.stringify({
    'sticker-pack-id': randomBytes(16).toString('hex'),
    'sticker-pack-name': pack,
    'sticker-pack-publisher': author,
    emojis: ['🔊'],
  }), 'utf8');
  const header = Buffer.from([
    0x49, 0x49, 0x2a, 0x00, 0x08, 0x00, 0x00, 0x00, 0x01, 0x00, 0x41, 0x57,
    0x07, 0x00, 0x00, 0x00, 0x00, 0x00, 0x16, 0x00, 0x00, 0x00,
  ]);
  const exif = Buffer.concat([header, json]);
  exif.writeUInt32LE(json.length, 14);
  const img = new webp.Image();
  await img.load(webpBuffer);
  img.exif = exif;
  return img.save(null);
}

/** videoBuffer -> { sticker, audio, seconds, waveform } (audio = null si el video no tiene) */
export async function buildSoundSticker(videoBuffer, { pack = 'SonidoSticker', author = 'bot', completo = false } = {}) {
  const input = tmp('.mp4');
  await writeFile(input, videoBuffer);
  try {
    const duration = await probe(input);
    const seconds = Math.min(duration || MAX_SECONDS, MAX_SECONDS);
    const [webpBuf, sound] = await Promise.all([
      toAnimatedWebp(input, seconds, completo),
      hasAudio(input).then((ok) => (ok ? toOpus(input, seconds) : null)),
    ]);
    const sticker = await addExif(webpBuf, pack, author);
    return {
      sticker,
      audio: sound?.audio ?? null,
      waveform: sound?.waveform ?? null,
      seconds: Math.max(1, Math.round(seconds)),
    };
  } finally {
    await rm(input);
  }
}
