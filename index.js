// Bot mínimo: responde a "#s+a" (con un video, o respondiendo a uno) con un sticker con sonido.
import makeWASocket, {
  useMultiFileAuthState,
  DisconnectReason,
  downloadMediaMessage,
} from '@whiskeysockets/baileys';
import * as baileysNs from '@whiskeysockets/baileys';
import pino from 'pino';
import readline from 'node:readline/promises';
import { buildSoundSticker } from './lib/convert.js';
import { installSoundStickerEncoder, sendSoundSticker } from './lib/soundSticker.js';

const COMMAND = '#s+a';
const MAX_BYTES = 10 * 1024 * 1024;
// Por defecto SOLO responde a tus propios mensajes. Para permitir otros: ALLOWED=5021234567,5491122334455
const ALLOWED = (process.env.ALLOWED || '').split(',').map((s) => s.trim()).filter(Boolean);

const logger = pino({ level: 'warn' });
installSoundStickerEncoder();

async function askPhone() {
  let phone = (process.env.PHONE || '').replace(/\D/g, '');
  if (!phone) {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    phone = (await rl.question('Número de WhatsApp con código de país, solo dígitos (ej: 50212345678): ')).replace(/\D/g, '');
    rl.close();
  }
  return phone;
}

let queue = Promise.resolve(); // un video a la vez
const enqueue = (fn) => (queue = queue.then(fn, fn));

const unwrap = (m) => m?.ephemeralMessage?.message ?? m?.viewOnceMessage?.message ?? m;
const isAllowed = (msg) =>
  msg.key.fromMe ||
  ALLOWED.some((n) => (msg.key.participant || msg.key.remoteJid || '').startsWith(`${n}@`));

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

async function handle(sock, msg) {
  const jid = msg.key.remoteJid;
  const target = findVideo(msg);
  if (!target) {
    return sock.sendMessage(jid, { text: `Envía un video con ${COMMAND} o responde a uno.` }, { quoted: msg });
  }
  try {
    const video = await downloadMediaMessage(target, 'buffer', {}, {
      logger, reuploadRequest: sock.updateMediaMessage,
    });
    if (video.length > MAX_BYTES) {
      return sock.sendMessage(jid, { text: 'El video pesa más de 10 MB.' }, { quoted: msg });
    }
    const out = await buildSoundSticker(video);
    if (!out.audio) {
      await sock.sendMessage(jid, { text: 'El video no tiene audio, va como sticker normal.' }, { quoted: msg });
      return sock.sendMessage(jid, { sticker: out.sticker }, { quoted: msg });
    }
    await sendSoundSticker(sock, jid, out, msg);
  } catch (e) {
    console.error('Error:', e.message);
    await sock.sendMessage(jid, { text: 'No se pudo crear el sticker.' }, { quoted: msg });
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
    if (connection === 'open') console.log('Conectado. Usa', COMMAND);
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

  sock.ev.on('messages.upsert', ({ messages, type }) => {
    if (type !== 'notify') return;
    for (const msg of messages) {
      const m = unwrap(msg.message);
      const text = m?.conversation || m?.extendedTextMessage?.text || m?.videoMessage?.caption || '';
      if (!text.trim().toLowerCase().startsWith(COMMAND) || !isAllowed(msg)) continue;
      enqueue(() => handle(sock, msg));
    }
  });
}

start();
