// Subbots temporales: sesiones extra de WhatsApp (Baileys) que solo atienden #s+a.
// Cada subbot vive en subbots/<número>/ y dura 5 h; después se desvincula y se borra.
import fs from 'node:fs';
import path from 'node:path';

export const MAX_SUBBOTS = 5;              // máximo de subbots a la vez (incluye los que esperan vincular)
const TTL_MS = 5 * 60 * 60 * 1000;         // duración de cada subbot: 5 horas
const PAIR_TIMEOUT_MS = 5 * 60 * 1000;     // tiempo para escribir el código de vinculación
const COOLDOWN_MS = 30 * 1000;             // espera mínima entre intentos del mismo número
const DIR = 'subbots';

let deps = null;
const sesiones = new Map();                // número -> { id, sock, meta, cerrando, timerVinculo }
const ultimoIntento = new Map();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const dirDe = (id) => path.join(DIR, id);
const metaFile = (id) => path.join(dirDe(id), 'meta.json');
const leerMeta = (id) => { try { return JSON.parse(fs.readFileSync(metaFile(id), 'utf8')); } catch { return null; } };
function guardarMeta(s) {
  try {
    fs.mkdirSync(dirDe(s.id), { recursive: true });
    fs.writeFileSync(metaFile(s.id), JSON.stringify(s.meta));
  } catch (e) { console.error('Subbot: no se pudo guardar meta:', e.message); }
}

async function conectar(s) {
  const { state, saveCreds } = await deps.useMultiFileAuthState(dirDe(s.id));
  if (s.cerrando) return null;
  const sock = deps.makeWASocket({
    auth: state,
    logger: deps.logger,
    ...(deps.version && { version: deps.version }),
    browser: deps.browser,
    ...(deps.agent && { agent: deps.agent, fetchAgent: deps.agent }),
    markOnlineOnConnect: false,
  });
  s.sock = sock;
  sock.ev.on('creds.update', saveCreds);

  sock.ev.on('connection.update', ({ connection, lastDisconnect }) => {
    if (s.sock !== sock || s.cerrando) return;
    if (connection === 'open' && !s.meta.vinculado) {
      s.meta.vinculado = true;
      s.meta.expira = Date.now() + TTL_MS;   // el día empieza a contar al vincular
      guardarMeta(s);
      clearTimeout(s.timerVinculo);
      deps.alVincular?.(s.id, s.meta.expira);
    }
    if (connection === 'close') {
      const code = lastDisconnect?.error?.output?.statusCode;
      if (code === deps.DisconnectReason.loggedOut) { eliminar(s.id); return; } // el dueño lo desvinculó
      // restartRequired es normal justo después de vincular; para el resto también se reconecta
      setTimeout(() => {
        if (!s.cerrando && sesiones.get(s.id) === s) conectar(s).catch(() => {});
      }, 3000);
    }
  });

  sock.ev.on('messages.upsert', ({ messages, type }) => {
    if (type !== 'notify' || s.cerrando || !s.meta.vinculado) return;
    for (const msg of messages) deps.alMensaje(sock, msg); // index.js decide qué se atiende (solo #s+a)
  });
  return sock;
}

export async function eliminar(id) {
  const s = sesiones.get(id);
  if (!s) {
    const existe = fs.existsSync(dirDe(id));
    fs.rmSync(dirDe(id), { recursive: true, force: true });
    return existe;
  }
  s.cerrando = true;
  clearTimeout(s.timerVinculo);
  sesiones.delete(id);
  if (s.meta.vinculado) {
    // logout quita el dispositivo vinculado del WhatsApp del dueño
    try { await Promise.race([s.sock?.logout(), sleep(5000)]); } catch { /* ya estaba cerrada */ }
  }
  try { s.sock?.end(undefined); } catch { /* nada */ }
  await sleep(500); // deja terminar escrituras pendientes antes de borrar la carpeta
  fs.rmSync(dirDe(id), { recursive: true, force: true });
  return true;
}

export async function crearSubbot(numero) {
  if (!/^\d{8,15}$/.test(numero)) return { error: 'numero' };
  const previa = sesiones.get(numero);
  if (previa?.meta.vinculado) return { error: 'activo', restante: previa.meta.expira - Date.now() };

  const espera = COOLDOWN_MS - (Date.now() - (ultimoIntento.get(numero) || 0));
  if (espera > 0) return { error: 'espera', segundos: Math.ceil(espera / 1000) };
  if (!previa && sesiones.size >= MAX_SUBBOTS) return { error: 'lleno' };
  ultimoIntento.set(numero, Date.now());

  // Intento anterior sin vincular: se descarta y se empieza de cero → código nuevo cada vez
  if (previa) await eliminar(numero);

  const s = {
    id: numero, sock: null, cerrando: false, timerVinculo: null,
    meta: { vinculado: false, expira: null, creado: Date.now() },
  };
  sesiones.set(numero, s);
  guardarMeta(s);
  s.timerVinculo = setTimeout(() => { if (!s.meta.vinculado) eliminar(numero); }, PAIR_TIMEOUT_MS);

  try {
    await conectar(s);
    await sleep(4000); // el socket necesita un momento antes de pedir el código
    const code = await s.sock.requestPairingCode(numero);
    return { code };
  } catch (e) {
    await eliminar(numero);
    return { error: 'fallo', detalle: e.message };
  }
}

export function listar() {
  return [...sesiones.values()].map((s) => ({
    numero: s.id,
    vinculado: s.meta.vinculado,
    restante: s.meta.vinculado ? s.meta.expira - Date.now() : null,
  }));
}

async function restaurar() {
  if (!fs.existsSync(DIR)) return;
  for (const id of fs.readdirSync(DIR)) {
    if (!/^\d+$/.test(id)) continue;
    const meta = leerMeta(id);
    // Sin vincular, vencido o por encima del límite: se borra
    if (!meta?.vinculado || Date.now() >= meta.expira || sesiones.size >= MAX_SUBBOTS) {
      fs.rmSync(dirDe(id), { recursive: true, force: true });
      continue;
    }
    const s = { id, sock: null, cerrando: false, timerVinculo: null, meta };
    sesiones.set(id, s);
    conectar(s).catch((e) => console.error(`Subbot ${id}:`, e.message));
    await sleep(1500); // no conectar todos de golpe
  }
}

// deps: { makeWASocket, useMultiFileAuthState, DisconnectReason, logger, version, browser,
//         agent (proxy, opcional), alMensaje(sock, msg), alVincular(numero, expira), alExpirar(numero) }
export function iniciar(d) {
  deps = d;
  restaurar().catch((e) => console.error('Subbots:', e.message));
  setInterval(async () => {
    for (const s of [...sesiones.values()]) {
      if (s.meta.vinculado && Date.now() >= s.meta.expira) {
        await eliminar(s.id);
        deps.alExpirar?.(s.id);
      }
    }
  }, 60 * 1000).unref();
}
