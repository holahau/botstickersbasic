// Mensajes de consola con colores (ANSI, funciona en Termux)
const c = (n, t) => `\x1b[1;38;5;${n}m${t}\x1b[0m`;

export function banner() {
  console.log(
    `\n${c(51, 'BOT')}${c(201, 'STICKERS')}${c(226, 'BASIC')}\n\n` +
    `       ${c(255, 'BY')}\n\n` +
    `   ${c(39, 'GONZA')}${c(208, 'CLOUD')}\n`,
  );
}

export function ok() {
  console.log('\n\x1b[1;92m✅ Bot conectado con éxito\x1b[0m\n');
}
