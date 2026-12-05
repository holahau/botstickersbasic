// Bot mínimo: responde a "#s+a" (con un video, o respondiendo a uno) con un sticker con sonido.
import { agent as proxyAgent } from './lib/proxy.js'; // primero: activa el proxy antes que nada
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
import * as subbots from './lib/subbots.js';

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

// ─── Subbots ───────────────────────────────────────────────────────────────
let mainSock = null; // socket del bot principal (para avisar a los dueños de subbots)
let subbotsIniciados = false;
const fmtCodigo = (c) => (c.length === 8 ? `${c.slice(0, 4)}-${c.slice(4)}` : c);
const fmtTiempo = (ms) => {
  const m = Math.max(1, Math.round(ms / 60000));
  return m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`;
};

// Los subbots solo atienden #s+a, solo de su dueño (mensajes propios) y comparten la cola.
function subbotMensaje(sock, msg) {
  if (!msg.key.fromMe || !getText(msg).trim().toLowerCase().startsWith(COMMAND)) return;
  if (pending >= MAX_PENDING) {
    sock.sendMessage(msg.key.remoteJid, { text: 'Estoy ocupado, intenta en un momento.' }, { quoted: msg }).catch(() => {});
    return;
  }
  pending++;
  enqueue(() => handle(sock, msg).finally(() => { pending--; }));
}

function iniciarSubbots(version) {
  if (subbotsIniciados) return;
  subbotsIniciados = true;
  const aviso = (n, text) => mainSock?.sendMessage(`${n}@s.whatsapp.net`, { text }).catch(() => {});
  subbots.iniciar({
    makeWASocket, useMultiFileAuthState, DisconnectReason, logger, version, agent: proxyAgent,
    browser: baileysNs.Browsers?.ubuntu?.('Chrome') ?? ['Ubuntu', 'Chrome', '22.04.4'],
    alMensaje: subbotMensaje,
    alVincular: (n, exp) => aviso(n, `✅ Subbot conectado. Dura ${fmtTiempo(exp - Date.now())}. Usa ${COMMAND} con un video.`),
    alExpirar: (n) => aviso(n, `⌛ Tu subbot expiró (5 h). Para volver a usarlo envía: #subbot ${n}`),
  });
}

// Texto de #menu / #ayuda. Los comandos de dueño solo se muestran al dueño.
function menuTexto(esDueno) {
  let t =
    '*🤖 Comandos*\n\n' +
    `• *${COMMAND}* — Convierte un video en sticker animado con sonido. Envíalo con el video, respóndelo o usa un link (TikTok, YouTube, Instagram, .mp4).\n` +
    `• *${COMMAND} completo* — Igual, pero conserva el video entero en vez de recortarlo a cuadrado.\n` +
    '• *#subbot <número>* — (por privado) Genera un código para vincular tu número como subbot temporal de 5 h y usar ' + COMMAND + ' desde tu cuenta.\n' +
    '• *#menu* o *#ayuda* — Muestra esta lista.\n';
  if (esDueno) {
    t +=
      '\n*🔧 Solo dueño*\n\n' +
      '• *#activar* — (en un grupo) Permite que todos usen ' + COMMAND + ' en ese grupo.\n' +
      '• *#desactivar* — (en un grupo) Apaga el bot en ese grupo.\n' +
      '• *#subbots* — Lista los subbots y el tiempo que les queda.\n' +
      '• *#delsubbot <número>* — Elimina un subbot y lo desvincula.\n';
  }
  return t;
}

// #subbot <número> (cualquiera, por privado) · #subbots y #delsubbot <número> (solo el dueño)
async function comandoSubbot(sock, msg, name, numero) {
  const jid = msg.key.remoteJid;
  const reply = (text) => sock.sendMessage(jid, { text }, { quoted: msg });

  if (name === '#subbots') {
    if (!msg.key.fromMe) return;
    const l = subbots.listar();
    return reply(l.length
      ? `Subbots (${l.length}/${subbots.MAX_SUBBOTS}):\n` + l.map((x) =>
        `• ${x.numero} — ${x.vinculado ? `activo, quedan ${fmtTiempo(x.restante)}` : 'esperando vinculación'}`).join('\n')
      : `No hay subbots (0/${subbots.MAX_SUBBOTS}).`);
  }
  if (name === '#delsubbot') {
    if (!msg.key.fromMe) return;
    if (!numero) return reply('Uso: #delsubbot <número>');
    return reply((await subbots.eliminar(numero)) ? `🗑️ Subbot ${numero} eliminado.` : 'Ese número no tiene subbot.');
  }

  // #subbot <número>
  if (isGroup(jid)) return reply('Pide tu subbot por privado, para que nadie vea el código.');
  if (!numero) return reply('Uso: #subbot <tu número con código de país, solo dígitos>\nEjemplo: #subbot 50212345678');
  await react(sock, msg, '⏳');
  const r = await subbots.crearSubbot(numero);
  if (r.error) {
    await react(sock, msg, '❌');
    const textos = {
      numero: 'Número inválido. Usa código de país y solo dígitos (8 a 15).',
      activo: `Ese número ya tiene un subbot activo (quedan ${fmtTiempo(r.restante ?? 0)}).`,
      espera: `Espera ${r.segundos ?? 30} s antes de pedir otro código.`,
      lleno: `No hay cupo: ya hay ${subbots.MAX_SUBBOTS} subbots. Intenta más tarde.`,
      fallo: 'No se pudo generar el código. Intenta de nuevo en un minuto.',
    };
    return reply(textos[r.error]);
  }
  await react(sock, msg, '✅');
  return reply(
    `🔑 Código para ${numero}:\n\n*${fmtCodigo(r.code)}*\n\n` +
    '1. En ese WhatsApp: Dispositivos vinculados > Vincular con el número de teléfono\n' +
    '2. Escribe el código (tienes 5 min).\n\n' +
    `El subbot dura 5 horas y solo responde a ${COMMAND}. Si pides otro código antes de vincular, el anterior deja de servir.`,
  );
}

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
    ...(proxyAgent && { agent: proxyAgent, fetchAgent: proxyAgent }),
  });

  mainSock = sock;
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
    if (connection === 'open') { ok(); iniciarSubbots(version); }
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

      // #menu / #ayuda: en privado cualquiera; en grupos solo si el bot está permitido ahí
      if ((cmd === '#menu' || cmd === '#ayuda') && (!isGroup(jid) || isAllowed(msg))) {
        await sock.sendMessage(jid, { text: menuTexto(!!msg.key.fromMe) }, { quoted: msg });
        continue;
      }

      const [name, arg = ''] = cmd.split(/\s+/);
      if (name === '#subbot' || name === '#subbots' || name === '#delsubbot') {
        await comandoSubbot(sock, msg, name, arg.replace(/\D/g, '')).catch((e) => console.error('Subbot:', e.message));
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
