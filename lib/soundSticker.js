// Envío de un sticker con audio DENTRO del mismo mensaje.
// Baileys no conoce este formato, así que se amplía el protobuf a mano.
// Los números de campo vienen del análisis del repo opgbl/BotStickers:
// pueden cambiar si WhatsApp modifica el formato.
import {
  proto,
  generateWAMessageContent,
  generateWAMessageFromContent,
  prepareWAMessageMedia,
} from '@whiskeysockets/baileys';

const SOUND_STICKER_FIELD = 134;   // Message.audioStickerMessage (FutureProofMessage)
const STICKER_AUDIO_FIELD = 26;    // StickerMessage.audioMessage
const STICKER_PREMIUM_FIELD = 24;  // StickerMessage.premium
const CONTEXT_INFO_FIELD = 17;     // AudioMessage.contextInfo
const MEDIA_DOMAIN_INFO_FIELD = 74;
const MEDIA_KEY_DOMAIN_E2EE_CHAT = 1;

const hasOwn = (o, k) => o != null && o[k] != null && Object.prototype.hasOwnProperty.call(o, k);

let installed = false;
export function installSoundStickerEncoder() {
  if (installed) return;
  installed = true;
  const { Message } = proto;
  const { StickerMessage, AudioMessage, FutureProofMessage } = Message;

  // 1) El sticker puede llevar un audioMessage (campo 26) y premium (campo 24)
  const encodeSticker = StickerMessage.encode.bind(StickerMessage);
  StickerMessage.encode = function encode(m, w) {
    w = encodeSticker(m, w);
    if (hasOwn(m, 'premium')) w.uint32(STICKER_PREMIUM_FIELD * 8).int32(m.premium);
    if (hasOwn(m, 'audioMessage')) {
      const audio = m.audioMessage;
      AudioMessage.encode(audio, w.uint32(STICKER_AUDIO_FIELD * 8 + 2).fork());
      if (audio.mediaKey && !hasOwn(audio, 'contextInfo')) {
        w.uint32(CONTEXT_INFO_FIELD * 8 + 2).fork()
          .uint32(MEDIA_DOMAIN_INFO_FIELD * 8 + 2).fork()
          .uint32(1 * 8).int32(MEDIA_KEY_DOMAIN_E2EE_CHAT)
          .uint32(2 * 8 + 2).bytes(audio.mediaKey)
          .ldelim()
          .ldelim();
      }
      w.ldelim();
    }
    return w;
  };

  // 2) El mensaje puede llevar audioStickerMessage (campo 134)
  const encodeMessage = Message.encode.bind(Message);
  Message.encode = function encode(m, w) {
    w = encodeMessage(m, w);
    if (hasOwn(m, 'audioStickerMessage')) {
      const field = w.uint32(SOUND_STICKER_FIELD * 8 + 2);
      FutureProofMessage.encode(m.audioStickerMessage, field.fork()).ldelim();
    }
    return w;
  };
}

const isAnimatedWebp = (buf) => buf.toString('ascii', 8, 12) === 'WEBP' && buf.indexOf('ANIM', 12, 'ascii') !== -1;

export async function sendSoundSticker(sock, jid, { sticker, audio, seconds, waveform }, quoted) {
  const upload = sock.waUploadToServer;

  const [stickerContent, { audioMessage }] = await Promise.all([
    generateWAMessageContent({ sticker }, { upload }),
    prepareWAMessageMedia({ audio, mimetype: 'audio/ogg; codecs=opus' }, { upload }),
  ]);
  audioMessage.seconds = seconds;
  if (waveform) audioMessage.waveform = waveform;

  const built = generateWAMessageFromContent(jid, stickerContent, { userJid: sock.user?.id, quoted });
  const { stickerMessage, messageContextInfo } = built.message;

  stickerMessage.audioMessage = audioMessage;     // <- el audio va dentro del sticker
  stickerMessage.isAnimated = isAnimatedWebp(sticker);
  stickerMessage.stickerSentTs = Date.now();
  stickerMessage.isAvatar = false;
  stickerMessage.isAiSticker = false;
  stickerMessage.isLottie = false;
  stickerMessage.premium = 0;

  // stickerMessage solo en el prototipo: Baileys lo "ve" al enviar, pero
  // el encoder únicamente serializa el campo propio audioStickerMessage.
  const content = Object.create({ stickerMessage });
  content.audioStickerMessage = { message: { stickerMessage } };
  if (messageContextInfo) content.messageContextInfo = messageContextInfo;

  await sock.relayMessage(jid, content, { messageId: built.key.id });
  return built;
}
