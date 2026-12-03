// Descarga de videos desde links, con protección contra links peligrosos (SSRF).
//  - Redes sociales conocidas (TikTok, YouTube, etc.) -> yt-dlp (hay que instalarlo)
//  - Links directos a un video (.mp4, etc.)           -> descarga directa con límites
import http from 'node:http';
import https from 'node:https';
import dnsCb from 'node:dns';
import net from 'node:net';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { readdir, readFile, stat, unlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';

const run = promisify(execFile);
const YTDLP = process.env.YTDLP_PATH || 'yt-dlp';

export const LINK_RE = /https?:\/\/[^\s]+/i;

// Errores con mensaje seguro para mostrarlo al usuario en el chat
export class LinkError extends Error {}

// yt-dlp solo se usa con estos sitios (evita que lo apunten a servidores internos)
const HOSTS_YTDLP = [
  'tiktok.com', 'youtube.com', 'youtu.be', 'instagram.com', 'facebook.com', 'fb.watch',
  'twitter.com', 'x.com', 'reddit.com', 'redd.it', 'vimeo.com', 'streamable.com',
];
const hostPermitido = (host) => HOSTS_YTDLP.some((d) => host === d || host.endsWith(`.${d}`));

function esPrivada(ip) {
  if (net.isIPv4(ip)) {
    const [a, b, c] = ip.split('.').map(Number);
    return a === 0 || a === 10 || a === 127 || a >= 224 ||
      (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) || (a === 192 && b === 0 && c === 0) ||
      (a === 100 && b >= 64 && b <= 127);
  }
  if (net.isIPv6(ip)) {
    const l = ip.toLowerCase();
    if (l === '::' || l === '::1') return true;
    const dotted = l.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    if (dotted) return esPrivada(dotted[1]);
    const hex = l.match(/^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
    if (hex) {
      const n = (parseInt(hex[1], 16) << 16) | parseInt(hex[2], 16);
      return esPrivada([n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join('.'));
    }
    return /^f[cd]/.test(l) || /^fe[89ab]/.test(l) || l.startsWith('ff');
  }
  return true;
}

function validar(texto) {
  let url;
  try { url = new URL(texto); } catch { throw new LinkError('Ese link no es válido.'); }
  if (!['http:', 'https:'].includes(url.protocol)) throw new LinkError('Solo se aceptan links http o https.');
  if (url.username || url.password) throw new LinkError('Ese link no es válido.');
  if (url.port && !['80', '443'].includes(url.port)) throw new LinkError('Ese link no está permitido.');
  const host = url.hostname.replace(/^\[|\]$/g, '');
  if (net.isIP(host) && esPrivada(host)) throw new LinkError('Ese link apunta a una dirección no permitida.');
  return url;
}

// Se ejecuta al momento de conectar: revisa la IP real a la que se va a llamar
function safeLookup(hostname, options, cb) {
  dnsCb.lookup(hostname, { ...options, all: true }, (err, addrs) => {
    if (err) return cb(err);
    if (!addrs.length || addrs.some((a) => esPrivada(a.address))) {
      return cb(new LinkError('Ese link apunta a una dirección no permitida.'));
    }
    if (options && options.all) return cb(null, addrs);
    return cb(null, addrs[0].address, addrs[0].family);
  });
}

export function descargarDirecto(urlTexto, maxBytes, redirecciones = 3, lookup = safeLookup) {
  const url = validar(urlTexto);
  return new Promise((resolve, reject) => {
    const modulo = url.protocol === 'https:' ? https : http;
    const req = modulo.get(url, {
      lookup, agent: false, timeout: 20000, headers: { 'user-agent': 'Mozilla/5.0' }, // agent:false = sin reutilizar conexiones
    }, (res) => {
      if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location) {
        res.resume();
        if (redirecciones <= 0) return reject(new LinkError('El link tiene demasiadas redirecciones.'));
        let siguiente;
        try { siguiente = new URL(res.headers.location, url).toString(); } catch { return reject(new LinkError('Ese link no es válido.')); }
        return resolve(descargarDirecto(siguiente, maxBytes, redirecciones - 1, lookup));
      }
      if (res.statusCode !== 200) {
        res.resume();
        return reject(new LinkError(`No se pudo descargar el link (error ${res.statusCode}).`));
      }
      const tipo = (res.headers['content-type'] || '').toLowerCase();
      const esVideo = tipo.startsWith('video/') ||
        (tipo === 'application/octet-stream' && /\.(mp4|mov|webm|mkv|m4v)$/i.test(url.pathname));
      if (!esVideo) {
        res.resume();
        return reject(new LinkError('Ese link no es un video directo. Para TikTok, YouTube, etc. instala yt-dlp.'));
      }
      if (Number(res.headers['content-length'] || 0) > maxBytes) {
        res.resume();
        return reject(new LinkError('El video pesa más de 10 MB.'));
      }
      const partes = [];
      let total = 0;
      res.on('data', (c) => {
        total += c.length;
        if (total > maxBytes) { req.destroy(new LinkError('El video pesa más de 10 MB.')); return; }
        partes.push(c);
      });
      res.on('end', () => resolve(Buffer.concat(partes)));
      res.on('error', reject);
    });
    req.on('error', reject);
    req.on('timeout', () => req.destroy(new LinkError('El link tardó demasiado en responder.')));
  });
}

async function conYtdlp(urlTexto, maxBytes) {
  const base = join(tmpdir(), `ytdl_${randomBytes(6).toString('hex')}`);
  const limpiar = async () => {
    const nombre = base.split('/').pop();
    const archivos = (await readdir(tmpdir()).catch(() => [])).filter((f) => f.startsWith(nombre));
    await Promise.all(archivos.map((f) => unlink(join(tmpdir(), f)).catch(() => {})));
  };
  try {
    await run(YTDLP, [
      '--ignore-config', '--no-playlist', '--no-warnings', '--quiet',
      '--max-filesize', '10M', '--socket-timeout', '20',
      '--match-filter', '!is_live & duration<=?300',
      '-f', 'bv*[height<=720][ext=mp4]+ba[ext=m4a]/b[height<=720][ext=mp4]/b[ext=mp4]/b',
      '--merge-output-format', 'mp4',
      '-o', `${base}.%(ext)s`,
      '--', urlTexto,
    ], { timeout: 120000 });
  } catch (e) {
    await limpiar();
    if (e.code === 'ENOENT') {
      throw new LinkError('Para links de redes sociales hace falta yt-dlp (pip install -U yt-dlp).');
    }
    throw new LinkError('No pude descargar ese video (puede ser privado, muy largo o no estar disponible).');
  }
  try {
    const nombre = base.split('/').pop();
    const archivo = (await readdir(tmpdir())).find((f) => f.startsWith(nombre));
    if (!archivo) throw new LinkError('No pude descargar ese video (pesa más de 10 MB o no está disponible).');
    const ruta = join(tmpdir(), archivo);
    if ((await stat(ruta)).size > maxBytes) throw new LinkError('El video pesa más de 10 MB.');
    return await readFile(ruta);
  } finally {
    await limpiar();
  }
}

export async function obtenerVideoDeLink(link, maxBytes) {
  const url = validar(link);
  if (hostPermitido(url.hostname)) return conYtdlp(url.toString(), maxBytes);
  return descargarDirecto(url.toString(), maxBytes);
}

export { esPrivada, validar };
