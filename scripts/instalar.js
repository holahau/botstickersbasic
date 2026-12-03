// Mensajes durante "npm install" (no usa dependencias)
import { banner } from '../lib/banner.js';

if (process.argv[2] === 'pre') {
  banner();
  console.log('\x1b[1;93m📦 Instalando dependencias...\x1b[0m esto puede tardar unos minutos.\n');
} else {
  console.log('\n\x1b[1;92m✅ Dependencias instaladas.\x1b[0m Inicia el bot con: \x1b[1mnpm start\x1b[0m\n');
}
