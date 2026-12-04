<div align="center">

<img src="assets/banner.svg" alt="BOTSTICKERSBASIC by GONZACLOUD" width="720">

### Turn videos and links into **animated stickers with sound** for WhatsApp, in a single message.

[🇪🇸 Español](README.md) · **🇬🇧 English**

![Node.js](https://img.shields.io/badge/Node.js-%E2%89%A5%2020-3c873a?logo=node.js&logoColor=white)
![Baileys](https://img.shields.io/badge/Baileys-7.0.0--rc14-25D366?logo=whatsapp&logoColor=white)
![ffmpeg](https://img.shields.io/badge/ffmpeg-required-007808?logo=ffmpeg&logoColor=white)
![Termux](https://img.shields.io/badge/Termux-compatible-000000?logo=android&logoColor=white)
![License](https://img.shields.io/badge/license-MIT-blue)

</div>

---

## ✨ Features

- 🔊 **Sound sticker in a single message**: the audio is embedded in the sticker, not sent separately.
- 🔗 **Stickers from links**: TikTok, YouTube, Instagram and more (via `yt-dlp`), or direct video links.
- 🖼️ **Automatic square crop** (512×512), or the full video with the `completo` option.
- ⏳ ✅ **Status reactions**: ⏳ while processing, ✅ when ready and ❌ on failure.
- 👥 **Group mode**: the owner enables the bot with `#activar` and every member can use it.
- 🤖 **Temporary subbots**: other people link their own number with `#subbot` (up to 5 at a time, 5 h each) and make stickers with `#s+a`.
- 🔑 **8-character pairing code** login, no QR scanning, with your number masked on screen.
- 🛡️ **Safe link downloads**: blocks internal addresses and limits size, duration and redirects.
- 📱 **Runs on Termux** (Android), Windows, macOS and Linux.
- 🏷️ **Custom label** on every sticker: `botstickersbasic • GonzaCloud`.

## 🖥️ Preview

<div align="center">
  <img src="assets/terminal.svg" alt="Console preview" width="560">
  <br><sub>Illustration of what the console looks like on startup.</sub>
</div>

<!--
  To add real screenshots:
  1. Create a "docs" folder and upload your screenshots (e.g. docs/chat.png).
  2. Remove the comment markers from these lines.

<div align="center">
  <img src="docs/chat.png" alt="Sound sticker in a chat" width="300">
</div>
-->

## 📋 Requirements

| Requirement | Version | Used for |
|-------------|---------|----------|
| [Node.js](https://nodejs.org) | 20 or newer | Running the bot |
| [ffmpeg](https://ffmpeg.org) | with `libwebp` and `libopus` | Converting video and audio |
| [yt-dlp](https://github.com/yt-dlp/yt-dlp) | *optional* | Stickers from TikTok, YouTube, etc. links |
| A WhatsApp account | | A **secondary number** is recommended |

## 🚀 Installation

### Termux (Android)

```bash
pkg update -y && pkg install -y git nodejs ffmpeg
git clone https://github.com/YOUR_USER/botstickersbasic.git
cd botstickersbasic
npm install
npm start
```

### Windows

```text
winget install OpenJS.NodeJS.LTS
winget install Gyan.FFmpeg
git clone https://github.com/YOUR_USER/botstickersbasic.git
cd botstickersbasic
npm install
npm start
```

### Linux / macOS

```bash
# Debian/Ubuntu: sudo apt install nodejs ffmpeg   |   macOS: brew install node ffmpeg
git clone https://github.com/YOUR_USER/botstickersbasic.git
cd botstickersbasic
npm install
npm start
```

### yt-dlp (optional, for social media links)

```bash
# Termux
pkg install -y python && pip install -U yt-dlp
# Windows
winget install yt-dlp.yt-dlp
# Linux / macOS
pip install -U yt-dlp
```

## 🔗 Linking your account

1. Run `npm start`.
2. Enter your number with country code, **digits only** (e.g. `50212345678`). You can also use `PHONE=50212345678 npm start`.
3. The bot prints an **8-character code**.
4. In WhatsApp: **Linked devices → Link with phone number instead** and type the code.
5. When you see **✅ Bot conectado con éxito** ("Bot connected successfully"), you're ready.

> Linking is done only once. The session is stored in `auth_info/`.

## 💬 Commands

| Command | Who | What it does |
|---------|-----|--------------|
| `#s+a` + a video | You / members of enabled groups | Creates a sound sticker from the video you sent |
| `#s+a` replying to a video | You / members of enabled groups | Creates a sound sticker from the quoted video |
| `#s+a <link>` | You / members of enabled groups | Downloads the video from the link (TikTok, YouTube, Instagram, direct `.mp4` link…) and turns it into a sticker |
| `#s+a completo` | You / members of enabled groups | **Option**: no cropping, shows the whole video with transparent borders. Works with a video or a link |
| `#activar` | Owner only, inside a group | Enables the bot in that group |
| `#desactivar` | Owner only, inside a group | Disables the bot in that group |
| `#subbot <number>` | Anyone, in a private chat | Generates a pairing code to link a temporary 5 h subbot |
| `#subbots` | Owner only | Lists the subbots and the time they have left |
| `#delsubbot <number>` | Owner only | Removes a subbot and unlinks it |

> The command words `#activar`, `#desactivar` and `completo` are in Spanish ("enable", "disable", "full").

**Examples**

```text
#s+a                                        (sent together with a video)
#s+a https://vm.tiktok.com/ZM1234567/
#s+a https://youtu.be/abcdefghijk completo
#s+a https://example.com/video.mp4
```

### About links

| Link type | How it is downloaded | Needs |
|-----------|----------------------|-------|
| TikTok, YouTube, Instagram, Facebook, X/Twitter, Reddit, Vimeo, Streamable | `yt-dlp` | `yt-dlp` installed |
| Direct video link (`.mp4`, `.webm`, `.mov`…) | Direct download | The server must reply with a `video/*` type |

**Limits:** 10 MB, 10-second sticker, 720p, and videos up to 5 minutes (for `yt-dlp`).

**Security:** the bot rejects links to internal addresses (`localhost`, `192.168.x.x`, `10.x.x.x`…), links with credentials, ports other than 80/443, and more than 3 redirects. With `yt-dlp` it only accepts the sites listed in the table.

## 🤖 Subbots

A subbot is another WhatsApp number connected to your bot temporarily. **It only answers `#s+a`**.

1. The person messages you **privately**: `#subbot 50212345678` (their number, with country code, digits only).
2. The bot replies with an **8-character code**.
3. On that WhatsApp: **Linked devices → Link with phone number** and type the code (they have 5 minutes).
4. Once linked, the bot notifies them and they can use `#s+a` from their own account.

**Rules**

- **At most 5 subbots** at a time (ones still waiting to be linked count too).
- **They last 5 hours** from the moment they are linked. When time is up they are unlinked, deleted and the owner is notified; to continue, they ask for `#subbot <number>` again.
- **A new code on every attempt**: asking again before linking invalidates the previous code. There is a 30 s wait between attempts for the same number.
- A subbot **only handles `#s+a`** and only the messages of its own owner. It shares the video queue with the main bot.
- Each session is stored in `subbots/<number>/`. If you restart the bot, active subbots reconnect on their own.

## ⚙️ Configuration

Optional environment variables:

| Variable | Description | Example |
|----------|-------------|---------|
| `PHONE` | Number used for linking, skips the prompt | `PHONE=50212345678` |
| `ALLOWED` | Numbers allowed to use the bot in private chats, comma-separated | `ALLOWED=50211111111,50222222222` |
| `FFMPEG_PATH` | Path to ffmpeg if it is not in PATH | `/usr/bin/ffmpeg` |
| `FFPROBE_PATH` | Path to ffprobe if it is not in PATH | `/usr/bin/ffprobe` |
| `YTDLP_PATH` | Path to yt-dlp if it is not in PATH | `/usr/local/bin/yt-dlp` |

Values you can change in the code:

| Where | Constant | Default |
|-------|----------|---------|
| `index.js` | `PACK_LABEL` | `botstickersbasic • GonzaCloud` |
| `index.js` | `MAX_BYTES` (max video size) | 10 MB |
| `index.js` | `MAX_PENDING` (queued videos) | 5 |
| `lib/convert.js` | `MAX_SECONDS` (max duration) | 10 s |
| `lib/descargar.js` | `HOSTS_YTDLP` (sites allowed with yt-dlp) | TikTok, YouTube, Instagram… |
| `lib/subbots.js` | `MAX_SUBBOTS` (subbots at a time) | 5 |
| `lib/subbots.js` | `TTL_MS` (lifetime of each subbot) | 5 h |
| `lib/subbots.js` | `PAIR_TIMEOUT_MS` (time to type the code) | 5 min |
| `lib/subbots.js` | `COOLDOWN_MS` (wait between attempts) | 30 s |

## 🧠 How it works

1. Gets the video (sent, quoted or downloaded from a link).
2. Converts it with **ffmpeg** to a 512×512 animated webp, without audio and under ~1 MB.
3. Extracts the audio as **ogg/opus** and computes a 32-bar **waveform**.
4. Uploads both to WhatsApp and sends them **inside one message**: the audio is nested in the sticker.

WhatsApp does not document this format and Baileys does not include it, so `lib/soundSticker.js` extends the protobuf by hand (fields `134`, `26` and `24`).

**Subbots** are extra Baileys sessions inside the same process (`lib/subbots.js`), each with its own folder in `subbots/`. They reuse the same `#s+a` logic and the same ffmpeg queue.

## 📁 Project structure

```text
botstickersbasic/
├── index.js              # Bot: connection, commands, groups, subbots and reactions
├── lib/
│   ├── convert.js        # ffmpeg conversion (webp, opus, waveform)
│   ├── descargar.js      # Link downloads (yt-dlp / direct) with protection
│   ├── soundSticker.js   # Sound sticker sending (protobuf)
│   ├── subbots.js        # Temporary subbots (5 h, max. 5)
│   ├── telefono.js       # Asks for the number and masks it on screen
│   └── banner.js         # Colored console messages
├── scripts/
│   └── instalar.js       # Messages during npm install
├── assets/               # README images
├── package.json
├── README.md             # Español
└── README.en.md          # English
```

## 🛠️ Troubleshooting

| Symptom | What to do |
|---------|------------|
| `405 Connection Failure` | The client is outdated. Run `npm install` and check that the `Versión de WhatsApp Web` line appears on startup |
| `401` or "session rejected" | Run `rm -rf auth_info` and link again |
| The pairing code "expires" too fast | Open the "Link with phone number" screen first and don't close Termux |
| "Para links de redes sociales hace falta yt-dlp" | Install yt-dlp (see above) or set `YTDLP_PATH` |
| "Ese link no es un video directo" | The link doesn't point to a video file. For TikTok/YouTube, install yt-dlp |
| "No pude descargar ese video" | It may be private, too long (over 5 min) or deleted. Update yt-dlp with `pip install -U yt-dlp` |
| "El video no tiene audio" | The video has no audio track, so it is sent as a normal sticker |
| `ffmpeg: not found` | Install ffmpeg or set `FFMPEG_PATH` |
| "No hay cupo" when requesting a subbot | There are already 5. Wait for one to expire or remove one with `#delsubbot <number>` |
| "Espera N s antes de pedir otro código" | There is a 30 s wait between attempts for the same number |
| The subbot code doesn't work | Ask for another with `#subbot <number>`: every attempt creates a new code and invalidates the previous one. Type it within 5 min |
| The subbot stopped answering | They last 5 h. Ask for a new one with `#subbot <number>` |
| Stops when the screen is off (Termux) | Run `termux-wake-lock` and disable battery optimization |

> The bot's chat replies are in Spanish.

## ⚠️ Important notices

- **Unofficial.** It uses [Baileys](https://github.com/WhiskeySockets/Baileys), a library not authorized by WhatsApp. **There is a risk of the number being banned**, especially if many people use it. Use a secondary number.
- **Protect `auth_info/`.** Anyone with that folder can access your WhatsApp. It is in `.gitignore`; never upload it.
- **Protect `subbots/`.** Each folder gives access to someone else's WhatsApp account. It is in `.gitignore`; never upload it. Every linked number also risks being banned.
- If you restart the bot, expired subbots are deleted, but they may still appear under *Linked devices* on the owner's phone until removed by hand.
- The sound sticker format is **reverse-engineered** and may stop working if WhatsApp changes it.
- Downloading videos from platforms may violate their terms of service or copyright. Use it responsibly.
- This project is not affiliated with or endorsed by WhatsApp or Meta.

## 🙏 Credits

- [Baileys](https://github.com/WhiskeySockets/Baileys): WhatsApp connection library.
- [opgbl/BotStickers](https://github.com/opgbl/BotStickers) (MIT): its code served as a reference for understanding how the sound sticker is built, and for the idea of creating stickers from links.
- [ffmpeg](https://ffmpeg.org), [yt-dlp](https://github.com/yt-dlp/yt-dlp) and [node-webpmux](https://github.com/ApeironTsuka/node-webpmux).

## 📄 License

Released under the **MIT** license. See the [LICENSE](LICENSE) file.

<div align="center">

Made by **GonzaCloud**

</div>
