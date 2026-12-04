<div align="center">

<img src="assets/banner.svg" alt="BOTSTICKERSBASIC by GONZACLOUD" width="720">

### Convierte videos y links en **stickers animados con sonido** para WhatsApp, en un solo mensaje.

**🇪🇸 Español** · [🇬🇧 English](README.en.md)

![Node.js](https://img.shields.io/badge/Node.js-%E2%89%A5%2020-3c873a?logo=node.js&logoColor=white)
![Baileys](https://img.shields.io/badge/Baileys-7.0.0--rc14-25D366?logo=whatsapp&logoColor=white)
![ffmpeg](https://img.shields.io/badge/ffmpeg-requerido-007808?logo=ffmpeg&logoColor=white)
![Termux](https://img.shields.io/badge/Termux-compatible-000000?logo=android&logoColor=white)
![License](https://img.shields.io/badge/licencia-MIT-blue)

</div>

---

## ✨ Características

- 🔊 **Sticker con sonido en un solo mensaje**: el audio va dentro del sticker, no como mensaje aparte.
- 🔗 **Stickers desde links**: TikTok, YouTube, Instagram y más (con `yt-dlp`), o links directos a un video.
- 🖼️ **Recorte cuadrado automático** (512×512), o el video completo con la opción `completo`.
- ⏳ ✅ **Reacciones de estado**: ⏳ mientras procesa, ✅ cuando está listo y ❌ si falla.
- 👥 **Modo grupos**: el dueño activa el bot con `#activar` y todos los miembros pueden usarlo.
- 🔑 **Vinculación por código** de 8 caracteres, sin escanear QR, con el número censurado en pantalla.
- 🛡️ **Descarga de links segura**: bloquea direcciones internas y limita peso, duración y redirecciones.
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

| Requisito | Versión | Para qué |
|-----------|---------|----------|
| [Node.js](https://nodejs.org) | 20 o superior | Ejecutar el bot |
| [ffmpeg](https://ffmpeg.org) | con `libwebp` y `libopus` | Convertir el video y el audio |
| [yt-dlp](https://github.com/yt-dlp/yt-dlp) | *opcional* | Stickers desde links de TikTok, YouTube, etc. |
| Una cuenta de WhatsApp | | Recomendado: un **número secundario** |

## 🚀 Instalación

### Termux (Android)

```bash
pkg update -y && pkg install -y git nodejs ffmpeg
git clone https://github.com/holahau/botstickersbasic.git
cd botstickersbasic
npm install
npm start
```

### Windows

```text
winget install OpenJS.NodeJS.LTS
winget install Gyan.FFmpeg
git clone https://github.com/holahau/botstickersbasic.git
cd botstickersbasic
npm install
npm start
```

### Linux / macOS

```bash
# Debian/Ubuntu: sudo apt install nodejs ffmpeg   |   macOS: brew install node ffmpeg
git clone https://github.com/holahau/botstickersbasic.git
cd botstickersbasic
npm install
npm start
```

### yt-dlp (opcional, para links de redes sociales)

```bash
# Termux
pkg install -y python && pip install -U yt-dlp
# Windows
winget install yt-dlp.yt-dlp
# Linux / macOS
pip install -U yt-dlp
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
| `#s+a` + un video | Tú / miembros de grupos activados | Crea el sticker con sonido a partir del video enviado |
| `#s+a` respondiendo a un video | Tú / miembros de grupos activados | Crea el sticker con sonido a partir del video citado |
| `#s+a <link>` | Tú / miembros de grupos activados | Descarga el video del link (TikTok, YouTube, Instagram, link directo a `.mp4`…) y lo vuelve sticker |
| `#s+a completo` | Tú / miembros de grupos activados | **Opción**: no recorta, muestra el video entero con bordes transparentes. Se puede combinar con un video o un link |
| `#activar` | Solo el dueño, en un grupo | Activa el bot en ese grupo |
| `#desactivar` | Solo el dueño, en un grupo | Desactiva el bot en ese grupo |
| `#actualizar` | Solo el dueño, en cualquier chat | Busca cambios en GitHub, los descarga y reinicia el bot |
| `#actualizar forzar` | Solo el dueño, en cualquier chat | Igual, pero reemplaza los archivos locales modificados por los de GitHub |

**Ejemplos**

```text
#s+a                                        (enviado junto con un video)
#s+a https://vm.tiktok.com/ZM1234567/
#s+a https://youtu.be/abcdefghijk completo
#s+a https://ejemplo.com/video.mp4
```

### Sobre los links

| Tipo de link | Cómo se descarga | Necesita |
|--------------|------------------|----------|
| TikTok, YouTube, Instagram, Facebook, X/Twitter, Reddit, Vimeo, Streamable | `yt-dlp` | Tener `yt-dlp` instalado |
| Link directo a un video (`.mp4`, `.webm`, `.mov`…) | Descarga directa | Que el servidor responda con tipo `video/*` |

**Límites:** 10 MB, 10 segundos de sticker, 720p y videos de hasta 5 minutos (para `yt-dlp`).

**Seguridad:** el bot rechaza links hacia direcciones internas (`localhost`, `192.168.x.x`, `10.x.x.x`…), links con usuario/contraseña, puertos distintos de 80/443 y más de 3 redirecciones. Con `yt-dlp` solo acepta los sitios de la tabla.

## 🔄 Actualizaciones

El bot puede actualizarse solo desde tu repositorio de GitHub, sin tocar la consola:

1. Sube tus cambios a GitHub.
2. Escribe `#actualizar` en cualquier chat (solo funciona con tus mensajes).
3. El bot revisa si hay cambios, los descarga con `git pull`, instala dependencias si cambió `package.json` y se reinicia.

Al conectarse, el bot también avisa en la consola si hay actualizaciones pendientes.

| Situación | Qué pasa |
|-----------|----------|
| Ya estás al día | Responde "Ya tienes la última versión" |
| Hay cambios nuevos | Los descarga, muestra los últimos cambios y se reinicia |
| Editaste archivos a mano y chocan con los de GitHub | Avisa. Usa `#actualizar forzar` para reemplazarlos |

**Requisitos:** haber instalado el bot con `git clone` (no desde un zip), tener `git` instalado y arrancar con `npm start` para que se reinicie solo. Tu sesión (`auth_info/`) y los grupos activados (`grupos.json`) **no se tocan** al actualizar. Si el repositorio es privado, git necesita tener guardadas tus credenciales.

> ⚠️ El bot ejecuta el código que baja de tu repositorio. Actualiza solo desde repositorios en los que confíes y protege tu cuenta de GitHub.

## ⚙️ Configuración

Variables de entorno opcionales:

| Variable | Descripción | Ejemplo |
|----------|-------------|---------|
| `PHONE` | Número para la vinculación, sin preguntar | `PHONE=50212345678` |
| `ALLOWED` | Números que pueden usar el bot en privado, separados por coma | `ALLOWED=50211111111,50222222222` |
| `FFMPEG_PATH` | Ruta de ffmpeg si no está en el PATH | `/usr/bin/ffmpeg` |
| `FFPROBE_PATH` | Ruta de ffprobe si no está en el PATH | `/usr/bin/ffprobe` |
| `YTDLP_PATH` | Ruta de yt-dlp si no está en el PATH | `/usr/local/bin/yt-dlp` |

Valores que puedes cambiar en el código:

| Dónde | Constante | Por defecto |
|-------|-----------|-------------|
| `index.js` | `PACK_LABEL` | `botstickersbasic • GonzaCloud` |
| `index.js` | `MAX_BYTES` (peso máximo del video) | 10 MB |
| `index.js` | `MAX_PENDING` (videos en espera) | 5 |
| `lib/convert.js` | `MAX_SECONDS` (duración máxima) | 10 s |
| `lib/descargar.js` | `HOSTS_YTDLP` (sitios permitidos con yt-dlp) | TikTok, YouTube, Instagram… |

## 🧠 Cómo funciona

1. Obtiene el video (enviado, citado o descargado de un link).
2. Lo convierte con **ffmpeg** a un webp animado de 512×512, sin audio y por debajo de ~1 MB.
3. Extrae el audio en **ogg/opus** y calcula una **waveform** de 32 barras.
4. Sube ambos a WhatsApp y los envía **dentro de un mismo mensaje**: el audio queda anidado en el sticker.

WhatsApp no documenta este formato y Baileys no lo incluye, así que `lib/soundSticker.js` amplía el protobuf a mano (campos `134`, `26` y `24`).

## 📁 Estructura

```text
botstickersbasic/
├── index.js              # Bot: conexión, comandos, grupos y reacciones
├── launcher.js           # Inicia el bot y lo reinicia tras #actualizar
├── lib/
│   ├── actualizar.js     # Actualización desde GitHub (git)
│   ├── convert.js        # Conversión con ffmpeg (webp, opus, waveform)
│   ├── descargar.js      # Descarga de links (yt-dlp / directa) con protección
│   ├── soundSticker.js   # Envío del sticker con audio (protobuf)
│   ├── telefono.js       # Pide el número y lo censura en pantalla
│   └── banner.js         # Mensajes de consola con colores
├── scripts/
│   └── instalar.js       # Mensajes durante npm install
├── assets/               # Imágenes del README
├── package.json
├── README.md             # Español
└── README.en.md          # English
```

## 🛠️ Solución de problemas

| Síntoma | Qué hacer |
|---------|-----------|
| `405 Connection Failure` | El cliente quedó desactualizado. Corre `npm install` y revisa que salga la línea `Versión de WhatsApp Web` al iniciar |
| `401` o "Sesión rechazada" | Ejecuta `rm -rf auth_info` y vincula de nuevo |
| El código "expira" muy rápido | Abre antes la pantalla "Vincular con el número de teléfono" y no cierres Termux |
| "Para links de redes sociales hace falta yt-dlp" | Instala yt-dlp (ver arriba) o define `YTDLP_PATH` |
| "Ese link no es un video directo" | El link no apunta a un archivo de video. Si es de TikTok/YouTube, instala yt-dlp |
| "No pude descargar ese video" | Puede ser privado, muy largo (más de 5 min) o estar borrado. Actualiza yt-dlp con `pip install -U yt-dlp` |
| "El video no tiene audio" | El video no trae pista de audio, se envía como sticker normal |
| `ffmpeg: not found` | Instala ffmpeg o define `FFMPEG_PATH` |
| `#actualizar` dice "no es un repositorio de git" | Instalaste desde un zip. Clona el repositorio con `git clone` |
| `#actualizar` dice "cambios locales que chocan" | Editaste archivos a mano. Usa `#actualizar forzar` |
| Tras `#actualizar` no se reinicia | Inícialo con `npm start` (no con `node index.js`) |
| Se cierra con la pantalla apagada (Termux) | Ejecuta `termux-wake-lock` y quita la optimización de batería |

## ⚠️ Avisos importantes

- **No es oficial.** Usa [Baileys](https://github.com/WhiskeySockets/Baileys), una librería no autorizada por WhatsApp. **Existe riesgo de bloqueo del número**, sobre todo si muchas personas lo usan. Usa un número secundario.
- **Protege `auth_info/`.** Quien tenga esa carpeta puede entrar a tu WhatsApp. Está en el `.gitignore`; nunca la subas.
- El formato de los stickers con sonido está **reconstruido** y puede dejar de funcionar si WhatsApp lo modifica.
- Descargar videos de plataformas puede ir contra sus términos de uso o los derechos de autor. Úsalo con responsabilidad.
- Este proyecto no está afiliado ni respaldado por WhatsApp ni por Meta.

## 📄 Licencia

Distribuido bajo licencia **MIT**. Consulta el archivo [LICENSE](LICENSE).

<div align="center">

Hecho por **GonzaCloud**

</div>
