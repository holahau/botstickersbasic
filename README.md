<div align="center">

<img src="assets/banner.svg" alt="BOTSTICKERSBASIC by GONZACLOUD" width="720">

### Convierte videos en **stickers animados con sonido** para WhatsApp, en un solo mensaje.

![Node.js](https://img.shields.io/badge/Node.js-%E2%89%A5%2020-3c873a?logo=node.js&logoColor=white)
![Baileys](https://img.shields.io/badge/Baileys-7.0.0--rc14-25D366?logo=whatsapp&logoColor=white)
![ffmpeg](https://img.shields.io/badge/ffmpeg-requerido-007808?logo=ffmpeg&logoColor=white)
![Termux](https://img.shields.io/badge/Termux-compatible-000000?logo=android&logoColor=white)
![License](https://img.shields.io/badge/licencia-MIT-blue)

</div>

---

## ✨ Características

- 🔊 **Sticker con sonido en un solo mensaje**: el audio va dentro del sticker, no como mensaje aparte.
- 🖼️ **Recorte cuadrado automático** (512×512) para que el sticker se vea completo, no como una tira angosta.
- ⏳ ✅ **Reacciones de estado**: ⏳ mientras procesa, ✅ cuando está listo y ❌ si falla.
- 👥 **Modo grupos**: el dueño activa el bot con `#activar` y todos los miembros pueden usarlo.
- 🔑 **Vinculación por código** de 8 caracteres, sin escanear QR.
- 📱 **Funciona en Termux** (Android), Windows, Mac y Linux.
- 🏷️ **Etiqueta propia** en cada sticker: `botstickersbasic • GonzaCloud`.

## 🖥️ Vista previa

<div align="center">
  <img src="assets/terminal.svg" alt="Vista previa de la consola" width="560">
  <br><sub>Ilustración de cómo se ve la consola al iniciar.</sub>
</div>

<!--
  Para agregar capturas reales:
  1. Crea una carpeta "docs" y sube tus capturas (por ejemplo docs/chat.png).
  2. Quita las marcas de comentario de estas líneas.

<div align="center">
  <img src="docs/chat.png" alt="Sticker con sonido en un chat" width="300">
</div>
-->

## 📋 Requisitos

| Requisito | Versión |
|-----------|---------|
| [Node.js](https://nodejs.org) | 20 o superior |
| [ffmpeg](https://ffmpeg.org) | con `libwebp` y `libopus` |
| Una cuenta de WhatsApp | recomendado: un **número secundario** |

## 🚀 Instalación

### Termux (Android)

```bash
pkg update -y && pkg install -y git nodejs ffmpeg
git clone https://github.com/TU_USUARIO/botstickersbasic.git
cd botstickersbasic
npm install
npm start
```

### Windows

```powershell
winget install OpenJS.NodeJS.LTS
winget install Gyan.FFmpeg
git clone https://github.com/TU_USUARIO/botstickersbasic.git
cd botstickersbasic
npm install
npm start
```

### Linux / macOS

```bash
# Debian/Ubuntu: sudo apt install nodejs ffmpeg   |   macOS: brew install node ffmpeg
git clone https://github.com/TU_USUARIO/botstickersbasic.git
cd botstickersbasic
npm install
npm start
```

## 🔗 Vincular tu cuenta

1. Ejecuta `npm start`.
2. Escribe tu número con código de país y **solo dígitos** (ej. `50212345678`). También puedes usar `PHONE=50212345678 npm start`.
3. El bot muestra un **código de 8 caracteres**.
4. En WhatsApp: **Dispositivos vinculados → Vincular con el número de teléfono** y escribe el código.
5. Cuando veas **✅ Bot conectado con éxito**, ya está listo.

> La vinculación se hace una sola vez. La sesión queda guardada en `auth_info/`.

## 💬 Comandos

| Comando | Quién | Qué hace |
|---------|-------|----------|
| `#s+a` | Tú / miembros de grupos activados | Envíalo con un video, o respondiendo a uno, para crear el sticker con sonido |
| `#activar` | Solo el dueño, en un grupo | Activa el bot en ese grupo |
| `#desactivar` | Solo el dueño, en un grupo | Desactiva el bot en ese grupo |

**Ejemplo:** manda un video con el texto `#s+a`, o responde a un video con `#s+a`.

## ⚙️ Configuración

Variables de entorno opcionales:

| Variable | Descripción | Ejemplo |
|----------|-------------|---------|
| `PHONE` | Número para la vinculación, sin preguntar | `PHONE=50212345678` |
| `ALLOWED` | Números que pueden usar el bot en privado, separados por coma | `ALLOWED=50211111111,50222222222` |
| `FFMPEG_PATH` | Ruta de ffmpeg si no está en el PATH | `/usr/bin/ffmpeg` |
| `FFPROBE_PATH` | Ruta de ffprobe si no está en el PATH | `/usr/bin/ffprobe` |

Valores que puedes cambiar en el código:

| Dónde | Constante | Por defecto |
|-------|-----------|-------------|
| `index.js` | `PACK_LABEL` | `botstickersbasic • GonzaCloud` |
| `index.js` | `MAX_BYTES` (peso máximo del video) | 10 MB |
| `index.js` | `MAX_PENDING` (videos en espera) | 5 |
| `lib/convert.js` | `MAX_SECONDS` (duración máxima) | 10 s |

## 🧠 Cómo funciona

1. Descarga el video y lo convierte con **ffmpeg** a un webp animado de 512×512, sin audio y por debajo de ~1 MB.
2. Extrae el audio en **ogg/opus** y calcula una **waveform** de 32 barras.
3. Sube ambos a WhatsApp y los envía **dentro de un mismo mensaje**: el audio queda anidado en el sticker.

WhatsApp no documenta este formato y Baileys no lo incluye, así que `lib/soundSticker.js` amplía el protobuf a mano (campos `134`, `26` y `24`).

## 📁 Estructura

```
botstickersbasic/
├── index.js              # Bot: conexión, comandos, grupos y reacciones
├── lib/
│   ├── convert.js        # Conversión con ffmpeg (webp, opus, waveform)
│   ├── soundSticker.js   # Envío del sticker con audio (protobuf)
│   └── banner.js         # Mensajes de consola con colores
├── assets/               # Imágenes del README
├── package.json
└── README.md
```

## 🛠️ Solución de problemas

| Síntoma | Qué hacer |
|---------|-----------|
| `405 Connection Failure` | El cliente quedó desactualizado. Corre `npm install` y revisa que salga la línea `Versión de WhatsApp Web` al iniciar |
| `401` o "Sesión rechazada" | Ejecuta `rm -rf auth_info` y vincula de nuevo |
| El código "expira" muy rápido | Abre antes la pantalla "Vincular con el número de teléfono" y no cierres Termux |
| "El video no tiene audio" | El video no trae pista de audio, se envía como sticker normal |
| `ffmpeg: not found` | Instala ffmpeg o define `FFMPEG_PATH` |
| Se cierra con la pantalla apagada (Termux) | Ejecuta `termux-wake-lock` y quita la optimización de batería |

## ⚠️ Avisos importantes

- **No es oficial.** Usa [Baileys](https://github.com/WhiskeySockets/Baileys), una librería no autorizada por WhatsApp. **Existe riesgo de bloqueo del número**, sobre todo si muchas personas lo usan. Usa un número secundario.
- **Protege `auth_info/`.** Quien tenga esa carpeta puede entrar a tu WhatsApp. Está en el `.gitignore`; nunca la subas.
- El formato de los stickers con sonido está **reconstruido** y puede dejar de funcionar si WhatsApp lo modifica.
- Este proyecto no está afiliado ni respaldado por WhatsApp ni por Meta.

## 🙏 Créditos

- [Baileys](https://github.com/WhiskeySockets/Baileys): librería de conexión con WhatsApp.
- [opgbl/BotStickers](https://github.com/opgbl/BotStickers) (MIT): su análisis sirvió de referencia para entender cómo se arma el sticker con audio.
- [ffmpeg](https://ffmpeg.org) y [node-webpmux](https://github.com/ApeironTsuka/node-webpmux).

## 📄 Licencia

Distribuido bajo licencia **MIT**. Consulta el archivo [LICENSE](LICENSE).

<div align="center">

Hecho por **GonzaCloud**

</div>
