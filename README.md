# sonidosticker

Bot mínimo de WhatsApp (Baileys) que convierte un video en un sticker animado con sonido, en un solo mensaje.

## Requisitos
- Node.js 20+
- ffmpeg (con libwebp y libopus) y ffprobe en el PATH (o FFMPEG_PATH / FFPROBE_PATH)

## Uso
    npm install
    npm start        # te pide tu número y muestra un código de 8 caracteres

Vinculación sin QR: en WhatsApp ve a Dispositivos vinculados > Vincular con el número de teléfono y escribe el código.
También puedes pasar el número directo: `PHONE=50212345678 npm start`

Manda un video con el texto `#s+a`, o responde a un video con `#s+a`.
Por defecto solo responde a tus propios mensajes. Para otros: `ALLOWED=5021234567 npm start`

## Ojo
- No es oficial: usa un número secundario (riesgo de bloqueo).
- Nunca compartas la carpeta `auth_info`: da acceso a tu WhatsApp.
- El formato del sticker con sonido está reconstruido (campos de protobuf 134, 26, 24); si WhatsApp lo cambia, dejará de funcionar.
