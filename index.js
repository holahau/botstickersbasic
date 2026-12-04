// Bot mínimo: responde a "#s+a" (con un video, o respondiendo a uno) con un sticker con sonido.
import makeWASocket, {
  useMultiFileAuthState,
  DisconnectReason,
  downloadMediaMessage,
} from '@whiskeysockets/baileys';
import * as baileysNs from '@whiskeysockets/baileys';
import fs from 'node:fs';
import pino from 'pino';
import { banner, ok } from './lib/banner.js';
import { askPhone } from './lib/telefono.js';
import { buildSoundSticker } from './lib/convert.js';
import { installSoundStickerEncoder, sendSoundSticker } from './lib/soundSticker.js';
import { LINK_RE, LinkError, obtenerVideoDeLink } from './lib/descargar.js';
import { actualizar, hayActualizacion, RESTART_CODE, UpdateError } from './lib/actualizar.js';

const COMMAND = '#s+a';
const MAX_BYTES = 10 * 1024 * 1024;
const PACK_LABEL = 'botstickersbasic • GonzaCloud'; // etiqueta del sticker
// Por defecto SOLO responde a tus propios mensajes. Para permitir otros: ALLOWED=5021234567,5491122334455
const ALLOWED = (process.env.ALLOWED || '').split(',').map((s) => s.trim()).filter(Boolean);

const logger = pino({ level: 'silent' });
console.info = () => {}; // libsignal imprime sesiones completas
console.warn = () => {};
installSoundStickerEncoder();


// Grupos activados con #activar (se guardan en grupos.json)
const GROUPS_FILE = 'grupos.json';
const groups = new Set((() => {
  try { return JSON.parse(fs.readFileSync(GROUPS_FILE, 'utf8')); } catch { return []; }
})());
const saveGroups = () => fs.writeFileSync(GROUPS_FILE, JSON.stringify([...groups]));
const isGroup = (jid) => !!jid && jid.endsWith('@g.us');

let queue = Promise.resolve(); // un video a la vez
const enqueue = (fn) => (queue = queue.then(fn, fn));
let pending = 0;
const MAX_PENDING = 5; // máximo de videos en espera

const unwrap = (m) => m?.ephemeralMessage?.message ?? m?.viewOnceMessage?.message ?? m;
const isAllowed = (msg) =>
  msg.key.fromMe ||
  (isGroup(msg.key.remoteJid) && groups.has(msg.key.remoteJid)) ||
  ALLOWED.some((n) => (msg.key.participant || msg.key.remoteJid || '').startsWith(`${n}@`));

const getText = (msg) => {
  const m = unwrap(msg.message);
  return m?.conversation || m?.extendedTextMessage?.text || m?.videoMessage?.caption || '';
};

function findVideo(msg) {
  const m = unwrap(msg.message);
  if (!m) return null;
  if (m.videoMessage) return msg;
  const ctx = Object.values(m).find((v) => v?.contextInfo?.quotedMessage)?.contextInfo;
  const quoted = unwrap(ctx?.quotedMessage);
  if (!quoted?.videoMessage) return null;
  return {
    key: { remoteJid: msg.key.remoteJid, id: ctx.stanzaId, participant: ctx.participant },
    message: quoted,
  };
}

// Reacción sobre el mensaje del comando (⏳ procesando, ✅ listo, ❌ error)
// #actualizar / #actualizar forzar: baja los cambios de GitHub y reinicia el bot
async function comandoActualizar(sock, msg, forzar) {
  const jid = msg.key.remoteJid;
  await react(sock, msg, '⏳');
  try {
    const r = await actualizar({ forzar });
    if (!r.actualizado) {
      await react(sock, msg, '✅');
      return sock.sendMessage(jid, { text: '✅ Ya tienes la última versión.' }, { quoted: msg });
    }
    const reinicia = !!process.env.BOT_LAUNCHER; // solo se reinicia solo si se inició con npm start
    const detalle = r.n
      ? `✅ Actualizado (${r.n} cambio${r.n > 1 ? 's' : ''}):\n${r.commits}`
      : '✅ Archivos locales restaurados a la versión de GitHub.';
    await react(sock, msg, '✅');
    await sock.sendMessage(jid, {
      text: `${detalle}\n\n${reinicia ? '🔄 Reiniciando...' : 'Reinicia el bot con npm start para aplicar los cambios.'}`,
    }, { quoted: msg });
    setTimeout(() => process.exit(reinicia ? RESTART_CODE : 0), 2000);
  } catch (e) {
    console.error('Error al actualizar:', e.message);
    await react(sock, msg, '❌');
    await sock.sendMessage(jid, { text: `❌ ${e instanceof UpdateError ? e.message : 'No se pudo actualizar.'}` }, { quoted: msg });
  }
}

const react = (sock, msg, emoji) =>
  sock.sendMessage(msg.key.remoteJid, { react: { text: emoji, key: msg.key } }).catch(() => {});

async function handle(sock, msg) {
  const jid = msg.key.remoteJid;
  const text = getText(msg);
  const link = text.match(LINK_RE)?.[0];          // #s+a <link>
  const completo = /\bcompleto\b/i.test(text);     // #s+a completo (sin recortar)
  const target = link ? null : findVideo(msg);
  if (!link && !target) {
    return sock.sendMessage(jid, {
      text: `Envía un video con ${COMMAND}, responde a uno o usa un link: ${COMMAND} <link>`,
    }, { quoted: msg });
  }
  await react(sock, msg, '⏳');
  try {
    const video = link
      ? await obtenerVideoDeLink(link, MAX_BYTES)
      : await downloadMediaMessage(target, 'buffer', {}, {
        logger, reuploadRequest: sock.updateMediaMessage,
      });
    if (video.length > MAX_BYTES) {
      await react(sock, msg, '❌');
      return sock.sendMessage(jid, { text: 'El video pesa más de 10 MB.' }, { quoted: msg });
    }
    const out = await buildSoundSticker(video, { pack: PACK_LABEL, author: '', completo });
    if (!out.audio) {
      await sock.sendMessage(jid, { text: 'El video no tiene audio, va como sticker normal.' }, { quoted: msg });
      await sock.sendMessage(jid, { sticker: out.sticker }, { quoted: msg });
      return react(sock, msg, '✅');
    }
    await sendSoundSticker(sock, jid, out, msg);
    await react(sock, msg, '✅');
  } catch (e) {
    console.error('Error:', e.message);
    await react(sock, msg, '❌');
    const aviso = e instanceof LinkError ? e.message : 'No se pudo crear el sticker.';
    await sock.sendMessage(jid, { text: aviso }, { quoted: msg });
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// WhatsApp rechaza versiones viejas del cliente (error 405 "Connection Failure"),
// así que se consulta la versión actual antes de conectar.
async function getVersion() {
  for (const name of ['fetchLatestWaWebVersion', 'fetchLatestBaileysVersion']) {
    try {
      const res = await baileysNs[name]?.();
      if (res?.version) {
        console.log(`Versión de WhatsApp Web: ${res.version.join('.')}`);
        return res.version;
      }
    } catch (e) {
      console.log(`No se pudo consultar la versión (${name}): ${e.message}`);
    }
  }
  return undefined; // usa la versión incluida en Baileys
}
let phoneCache = null;
let avisoActualizacion = false;

async function start() {
  const { state, saveCreds } = await useMultiFileAuthState('auth_info'); // NO compartas esta carpeta
  const needsPairing = !state.creds.registered;

  // Pedimos el número ANTES de conectar, así el mensaje aparece de inmediato
  if (needsPairing && !phoneCache) phoneCache = await askPhone();

  console.log('Conectando a WhatsApp...');
  const version = await getVersion();
  const sock = makeWASocket({
    auth: state,
    logger,
    ...(version && { version }),
    browser: baileysNs.Browsers?.ubuntu?.('Chrome') ?? ['Ubuntu', 'Chrome', '22.04.4'],
  });

  sock.ev.on('creds.update', saveCreds);

  if (needsPairing) {
    // Vinculación por código (sin QR). Se espera un momento a que el socket esté listo.
    (async () => {
      try {
        await sleep(4000);
        const code = await sock.requestPairingCode(phoneCache);
        console.log(`\nTu código de vinculación: ${code}`);
        console.log('WhatsApp > Dispositivos vinculados > Vincular con el número de teléfono > escribe el código.\n');
      } catch (e) {
        console.error('No se pudo pedir el código:', e.message);
      }
    })();
  }

  sock.ev.on('connection.update', ({ connection, lastDisconnect }) => {
    if (connection === 'open') {
      ok();
      if (!avisoActualizacion) {
        avisoActualizacion = true;
        hayActualizacion().then(({ n }) => {
          if (n) console.log(`\x1b[1;93m🔔 Hay ${n} actualización${n > 1 ? 'es' : ''} nueva${n > 1 ? 's' : ''}. Escribe #actualizar en cualquier chat.\x1b[0m\n`);
        }).catch(() => {});
      }
    }
    if (connection === 'close') {
      const code = lastDisconnect?.error?.output?.statusCode;
      const why = lastDisconnect?.error?.message || '';
      console.log('Conexión cerrada. Código:', code, why);
      if (code === DisconnectReason.loggedOut) {
        console.log('Sesión cerrada o rechazada. Ejecuta: rm -rf auth_info   y vuelve a iniciar con: npm start');
        process.exit(1);
      } else if (code === DisconnectReason.restartRequired) {
        setTimeout(start, 1000); // normal justo después de vincular
      } else if (needsPairing && !sock.authState.creds.registered) {
        // No reiniciamos solos: cada reinicio generaría un código nuevo e invalidaría el anterior.
        console.log('La conexión se cayó antes de terminar de vincular.');
        console.log('Espera 1-2 minutos, ejecuta: rm -rf auth_info   y luego: npm start');
        process.exit(1);
      } else {
        setTimeout(start, 3000);
      }
    }
  });

  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    if (type !== 'notify') return;
    for (const msg of messages) {
      const cmd = getText(msg).trim().toLowerCase();
      const jid = msg.key.remoteJid;

      // #actualizar: solo tú (el dueño del número), en cualquier chat
      if (cmd === '#actualizar' || cmd === '#actualizar forzar') {
        if (msg.key.fromMe) await comandoActualizar(sock, msg, cmd.endsWith('forzar'));
        continue;
      }

      // #activar / #desactivar: solo tú (el dueño del número) y solo en grupos
      if (cmd === '#activar' || cmd === '#desactivar') {
        if (!msg.key.fromMe) continue;
        if (!isGroup(jid)) {
          await sock.sendMessage(jid, { text: 'Este comando solo se usa dentro de un grupo.' }, { quoted: msg });
          continue;
        }
        if (cmd === '#activar') groups.add(jid); else groups.delete(jid);
        saveGroups();
        await sock.sendMessage(jid, {
          text: cmd === '#activar'
            ? `✅ Bot activado en este grupo. Todos pueden usar ${COMMAND} con un video.`
            : '🚫 Bot desactivado en este grupo.',
        }, { quoted: msg });
        continue;
      }

      if (!cmd.startsWith(COMMAND) || !isAllowed(msg)) continue;
      if (pending >= MAX_PENDING) {
        await sock.sendMessage(jid, { text: 'Estoy ocupado, intenta en un momento.' }, { quoted: msg });
        continue;
      }
      pending++;
      enqueue(() => handle(sock, msg).finally(() => { pending--; }));
    }
  });
}

banner();
start();
